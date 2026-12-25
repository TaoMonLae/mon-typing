import SwiftUI

extension Tutor {
    func stageItems() -> [TutorMenu.Item] {
        var items = course.stages.map { stage in
            TutorMenu.Item(title: stageName(stage.id), detail: t(stage.level)) {
                self.navigate(.lessons(stage.id))
            }
        }
        items.append(TutorMenu.Item(title: control("course"), separator: true) { self.navigate(.course) })
        return items
    }

    func uiFont(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        isMon || bilingual ? .mon(size) : .system(size: size, weight: weight)
    }

    func numberFont(_ size: CGFloat, weight: Font.Weight = .regular) -> Font {
        isMon ? .mon(size) : .system(size: size, weight: weight).monospacedDigit()
    }
}

struct ProgressTrack: View {
    let value: Int
    let total: Int

    var body: some View {
        GeometryReader { box in
            ZStack(alignment: .leading) {
                Capsule().fill(Color.primary.opacity(0.12))
                if value > 0 {
                    Capsule().fill(Color.amber).frame(
                        width: max(box.size.height, box.size.width * CGFloat(value) / CGFloat(max(1, total))))
                }
            }
        }
        .frame(height: 6)
        .accessibilityElement(children: .ignore)
        .accessibilityValue("\(value) / \(total)")
    }
}

struct OptionStrip<Value: Hashable>: View {
    let title: String
    let values: [Value]
    @Binding var selection: Value
    let label: (Value) -> String
    @Environment(\.isEnabled) private var enabled
    @FocusState private var focus: Value?

    var body: some View {
        HStack(spacing: 2) {
            ForEach(values, id: \.self) { value in
                let selected = selection == value
                let text = label(value)
                Button {
                    selection = value
                } label: {
                    Text(text)
                        .font(MonFont.label(text, size: 15))
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 6)
                        .frame(maxWidth: .infinity, minHeight: 34)
                        .foregroundColor(selected ? .ink : .primary)
                        .background(selected ? Color.amber : Color.clear, in: RoundedRectangle(cornerRadius: 7))
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(selected ? .isSelected : [])
                .focused($focus, equals: value)
            }
        }
        .padding(3)
        .background(Color.primary.opacity(0.07), in: RoundedRectangle(cornerRadius: 9))
        .opacity(enabled ? 1 : 0.55)
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
        .onMoveCommand { direction in
            guard enabled, let index = values.firstIndex(of: focus ?? selection) else { return }
            let next = index + (direction == .left ? -1 : direction == .right ? 1 : 0)
            guard next != index, values.indices.contains(next) else { return }
            selection = values[next]
            focus = selection
        }
    }
}

struct MenuPresented: PreferenceKey {
    static let defaultValue = false

    static func reduce(value: inout Bool, nextValue: () -> Bool) {
        value = nextValue() || value
    }
}

struct TutorMenu: View {
    struct Item {
        let title: String
        var detail: String = ""
        var completed = false
        var separator = false
        let action: () -> Void
    }
    let title: String
    let selected: Int
    let width: CGFloat
    let items: () -> [Item]
    @State private var open = false

    var body: some View {
        Button {
            open.toggle()
        } label: {
            HStack(spacing: 7) {
                Text(title).font(MonFont.label(title, size: 15))
                Image(systemName: "chevron.down").font(.system(size: 11, weight: .semibold))
            }.frame(minHeight: 28).contentShape(Rectangle())
        }
        .fixedSize()
        .buttonStyle(.plain)
        .preference(key: MenuPresented.self, value: open)
        .popover(isPresented: $open, arrowEdge: .bottom) {
            TutorMenuList(items: items(), selected: selected) { open = false }
                .frame(width: width)
        }
    }
}

struct TutorMenuList: View {
    let items: [TutorMenu.Item]
    let selected: Int
    let close: () -> Void
    @FocusState private var focus: Int?
    @State private var hovered: Int?

    var body: some View {
        ScrollViewReader { reader in
            ScrollView {
                VStack(spacing: 0) {
                    ForEach(items.indices, id: \.self) { i in
                        if items[i].separator { Divider().padding(.vertical, 4) }
                        row(i).id(i)
                    }
                }
            }
            .frame(height: min(380, CGFloat(items.count * 40 + items.filter(\.separator).count * 9)))
            .padding(7)
            .onAppear {
                reader.scrollTo(selected, anchor: .center)
                focus = selected
            }
            .onMoveCommand { direction in
                guard direction == .down || direction == .up else { return }
                let step = direction == .down ? 1 : -1
                var i = (focus ?? selected) + step
                while items.indices.contains(i) && items[i].completed { i += step }
                if items.indices.contains(i) {
                    hovered = nil
                    focus = i
                    reader.scrollTo(i)
                }
            }
            .onExitCommand(perform: close)
        }
    }

    private func row(_ index: Int) -> some View {
        let item = items[index]
        let highlighted = (hovered ?? focus) == index
        return Button {
            close()
            item.action()
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "checkmark").font(.system(size: 13, weight: .semibold))
                    .opacity(index == selected || item.completed ? 1 : 0)
                Text(item.title).font(MonFont.label(item.title, size: 16))
                Spacer(minLength: 6)
                if !item.detail.isEmpty {
                    Text(item.detail).font(MonFont.label(item.detail, size: 15)).foregroundColor(.secondary)
                }
            }
            .lineLimit(1)
            .padding(.horizontal, 10).frame(height: 40)
            .background(
                highlighted ? Color.primary.opacity(0.09) : .clear, in: RoundedRectangle(cornerRadius: 7)
            )
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .disabled(item.completed)
        .focused($focus, equals: index)
        .accessibilityAddTraits(index == selected ? .isSelected : [])
        .onHover { inside in
            if inside { hovered = index } else if hovered == index { hovered = nil }
        }
        .help(item.title)
    }
}
