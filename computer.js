const computer = navigator.userAgentData?.platform || navigator.platform;
const kindOfComputer = /mac/i.test(computer) ? "mac" : /win/i.test(computer) ? "windows" : "other";
page.dataset.computer = kindOfComputer;
page.dataset.install = kindOfComputer;
