const { platform, userAgent, userAgentData } = navigator;
const computer = userAgentData?.platform || platform;
const isLinuxComputer = platform === "Linux x86_64" && !/Android|CrOS/.test(userAgent);
const kindOfComputer = /mac/i.test(computer)
  ? "mac"
  : /win/i.test(computer)
    ? "windows"
    : isLinuxComputer
      ? "linux"
      : "other";
page.dataset.computer = kindOfComputer;
page.dataset.install = kindOfComputer;
