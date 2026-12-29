const MAC_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v1.0.0/Mon-Typing-1.0.0-Universal.dmg",
  version: "1.0.0",
  size: "4.9 MB",
};

const WINDOWS_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v1.0.0-windows-beta.1/Mon-Typing-1.0.0-beta.1-Windows-x64.exe",
  version: "1.0.0-beta.1",
  size: "2.3 MB",
};

const LINUX_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v0.1.0-linux-beta.1/Mon-Typing-0.1.0-beta.1-Linux-amd64.deb",
  version: "0.1.0-beta.1",
  size: "3.9 MB",
};

const LESSONS_IN_RELEASES = 421;

page.dataset.release = MAC_RELEASE.file ? "out" : "soon";
