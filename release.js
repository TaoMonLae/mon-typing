const MAC_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v1.1.0/Mon-Typing-1.1.0-Universal.dmg",
  version: "1.1.0",
  size: "7.7 MB",
};

const WINDOWS_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v1.0.1-windows-beta.1/Mon-Typing-1.0.1-beta.1-Windows-x64.exe",
  version: "1.0.1-beta.1",
  size: "2.4 MB",
};

const LINUX_RELEASE = {
  file: "https://github.com/TaoMonLae/mon-typing/releases/download/v0.1.1-linux-beta.1/Mon-Typing-0.1.1-beta.1-Linux-amd64.deb",
  version: "0.1.1-beta.1",
  size: "3.1 MB",
};

const LESSONS_IN_RELEASES = 513;

page.dataset.release = MAC_RELEASE.file ? "out" : "soon";
