// Sổ check dùng chung: mỗi check() là một ca, in PASS/FAIL ngay
// và gom tóm tắt cuối suite / cuối lần chạy.
export class Checks {
  constructor(suite, log) {
    this.suite = suite;
    this.log = log || console.log;
    this.pass = 0;
    this.fail = 0;
    this.failed = [];
  }
  check(name, ok, extra = "") {
    const line = `${ok ? "PASS" : "FAIL"} [${this.suite}] ${name}${extra ? " — " + extra : ""}`;
    this.log(line);
    if (ok) this.pass++;
    else {
      this.fail++;
      this.failed.push(name);
    }
    return !!ok;
  }
  get total() {
    return this.pass + this.fail;
  }
}
