import SwiftUI

struct SettingsView: View {
    @ObservedObject var tutor: Tutor

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 19) {
                section("interfaceLanguage") {
                    options(
                        "interfaceLanguage", selection: $tutor.progress.settings.language,
                        values: ["both", "mnw", "en"], names: ["မန် + English", "ဘာသာမန်", "English"])
                    options(
                        "appearance", selection: $tutor.progress.settings.appearance,
                        values: ["system", "light", "dark"])
                    options(
                        "textSize", selection: $tutor.progress.settings.textSize,
                        values: ["small", "medium", "large"])
                }
                section("keyboard") {
                    options(
                        "keyboard", selection: $tutor.progress.settings.layout, values: ["anonta", "a1"],
                        names: ["Mon Anonta", "Mon A1"])
                    Text(whole: tutor.t(tutor.settings.layout == "a1" ? "a1Note" : "anontaNote"))
                        .foregroundColor(.secondary)
                    options(
                        "wrongKeyRule", selection: $tutor.progress.settings.wrongKey,
                        values: ["wait", "backspace"])
                    Text(whole: tutor.t("wrongKeyNote")).foregroundColor(.secondary)
                    Divider()
                    Toggle(tutor.control("hands"), isOn: $tutor.progress.settings.hands)
                    Toggle(tutor.control("shiftLetters"), isOn: $tutor.progress.settings.shiftLetters)
                    Toggle(tutor.control("sounds"), isOn: $tutor.progress.settings.sounds)
                    Toggle(tutor.control("shuffle"), isOn: $tutor.progress.settings.shuffle)
                    Text(whole: tutor.t("shuffleNote")).foregroundColor(.secondary)
                }
                section("progressFile") {
                    Text(whole: tutor.t("progressFileNote")).foregroundColor(.secondary)
                    HStack(spacing: 10) {
                        Button(tutor.control("openFile"), action: tutor.importFile)
                        Button(tutor.control("saveToFile"), action: tutor.exportFile)
                    }.buttonStyle(ActionStyle(primary: false))
                }
                section("credits") {
                    ForEach(
                        [
                            "creditMaker", "creditFont", "creditBook", "creditWiki", "creditDictionary",
                            "creditMondict", "creditKeyboard",
                        ], id: \.self
                    ) { key in
                        Text(whole: tutor.t(key)).fixedSize(horizontal: false, vertical: true)
                    }
                    link("Mon Anonta · Keyman", Website.anonta)
                    link("Creative Commons BY-SA 4.0", Website.licence)
                }
                section("privacy") {
                    Text(whole: tutor.t("privacyNote")).fixedSize(horizontal: false, vertical: true)
                    link(tutor.control("privacyPolicy"), Website.privacy)
                }
            }.padding(30).frame(maxWidth: 780).frame(maxWidth: .infinity)
        }.onChange(of: tutor.settings) { _ in tutor.saveSoon() }
    }

    func link(_ title: String, _ destination: URL) -> some View {
        Link(title + " ↗", destination: destination).foregroundColor(.accentInk)
    }

    func options(_ title: String, selection: Binding<String>, values: [String], names: [String]? = nil)
        -> some View
    {
        HStack {
            Text(tutor.control(title))
            Spacer()
            OptionStrip(title: tutor.control(title), values: values, selection: selection) { value in
                if let names, let index = values.firstIndex(of: value) { return names[index] }
                return tutor.t(value)
            }.frame(width: 366)
        }
    }

    func section<Content: View>(_ title: String, @ViewBuilder content: () -> Content) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(tutor.control(title)).font(tutor.uiFont(17, weight: .semibold))
            VStack(alignment: .leading, spacing: 13) { content() }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(18).background(Color.wash, in: RoundedRectangle(cornerRadius: 14))
        }
    }
}
