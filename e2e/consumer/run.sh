#!/usr/bin/env bash
# External-consumer harness for @trycourier/react-designer. See README.md.
#
#   e2e/consumer/run.sh [--skip-build] [--host <name>] [--update-baseline] [--keep]
set -uo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
pkg="$repo/packages/react-designer"
# Outside the repo so neither npm nor pnpm sees the workspace.
work="${CONSUMER_TEST_DIR:-${TMPDIR:-/tmp}/courier-designer-consumer}"
work="${work%/}"
results="$work/results"
baseline="$here/bundle-size.baseline.json"
playwright_version="1.51.1"

skip_build=0
update_baseline=0
keep=0
hosts=(vite-react18 next-react19)
while [[ $# -gt 0 ]]; do
  case "$1" in
    --skip-build) skip_build=1 ;;
    --update-baseline) update_baseline=1 ;;
    --keep) keep=1 ;;
    --host) shift; hosts=("$1") ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
  shift
done

summary=()
failed=0
record() { # <status> <label>
  summary+=("$1  $2")
  [[ "$1" == FAIL ]] && failed=1
  return 0
}
step() { # <label> <log> <cmd...>; runs cmd, tees to log, records PASS/FAIL
  local label="$1" log="$2"; shift 2
  echo "==> $label"
  if "$@" >"$log" 2>&1; then
    record PASS "$label"
  else
    tail -n 40 "$log"
    echo "    (full log: $log)"
    record FAIL "$label"
    return 1
  fi
}

if [[ $keep -eq 0 ]]; then rm -rf "$work"; fi
mkdir -p "$work" "$results"
rm -f "$results/bundle-size.json"

if [[ $skip_build -eq 0 ]]; then
  step "build @trycourier/react-designer" "$results/package-build.log" \
    pnpm --dir "$pkg" run build || { printf '%s\n' "${summary[@]}"; exit 1; }
fi

step "dist imports are declared dependencies" "$results/dist-imports.log" \
  node "$here/check-dist-imports.mjs" "$pkg"
cat "$results/dist-imports.log"

rm -f "$work"/trycourier-react-designer-*.tgz
step "pnpm pack" "$results/pack.log" pnpm --dir "$pkg" pack --pack-destination "$work" \
  || { printf '%s\n' "${summary[@]}"; exit 1; }
tarball="$(ls "$work"/trycourier-react-designer-*.tgz)"
echo "    $tarball"

# Customers' installers differ: npm hoists, pnpm is strict. Use one of each.
installer_for() { [[ "$1" == next-* ]] && echo pnpm || echo npm; }

install_host() { # <dir> <installer>
  local dir="$1"
  if [[ "$2" == pnpm ]]; then
    (cd "$dir" && pnpm install --no-frozen-lockfile --config.strict-peer-dependencies=false)
  else
    (cd "$dir" && npm install --no-audit --no-fund)
  fi
}

# npm: "ERESOLVE overriding peer dependency" / "Conflicting peer dependency";
# pnpm: "unmet peer" / "missing peer" / "Issues with peer dependencies".
check_peer_warnings() { # <install log>
  if grep -Ein 'peer dep|unmet peer|missing peer|incorrect peer|conflicting peer|ERESOLVE' "$1"; then
    return 1
  fi
}

serve_cmd_for() { [[ "$1" == next-* ]] && echo "npm run start" || echo "npm run preview"; }
port_for() { [[ "$1" == next-* ]] && echo 4174 || echo 4173; }
assets_for() { [[ "$1" == next-* ]] && echo ".next/static" || echo "dist/assets"; }

runner="$work/runner"
runner_ready=0
setup_runner() {
  mkdir -p "$runner"
  cp "$here/runner/playwright.config.ts" "$here/runner/smoke.spec.ts" "$runner/"
  printf '{"private":true,"devDependencies":{"@playwright/test":"%s"}}\n' "$playwright_version" \
    >"$runner/package.json"
  (cd "$runner" && npm install --no-audit --no-fund && npx playwright install chromium)
}

for host in "${hosts[@]}"; do
  dir="$work/$host"
  installer="$(installer_for "$host")"
  rm -rf "$dir"
  cp -R "$here/hosts/$host" "$dir"
  harness_dir="$dir/src/harness"
  [[ "$host" == next-* ]] && harness_dir="$dir/app/harness"
  mkdir -p "$harness_dir"
  cp "$here/shared/DesignerHarness.tsx" "$harness_dir/"
  node -e '
    const fs = require("fs"), [file, tgz] = process.argv.slice(1);
    fs.writeFileSync(file, fs.readFileSync(file, "utf8").replace("__DESIGNER_TARBALL__", "file:" + tgz));
  ' "$dir/package.json" "$tarball"

  step "[$host] $installer install" "$results/$host-install.log" install_host "$dir" "$installer" || continue
  step "[$host] no peer-dependency warnings" "$results/$host-peers.log" \
    check_peer_warnings "$results/$host-install.log"
  step "[$host] tsc --noEmit" "$results/$host-typecheck.log" \
    bash -c "cd '$dir' && npx tsc --noEmit -p tsconfig.json" || continue
  (cd "$dir" && npx tsc --noEmit -p tsconfig.json --skipLibCheck false >"$results/$host-libcheck-tsc.log" 2>&1)
  step "[$host] shipped .d.ts errors are all known" "$results/$host-libcheck.log" \
    node "$here/check-lib-types.mjs" "$results/$host-libcheck-tsc.log"
  cat "$results/$host-libcheck.log"
  step "[$host] production build" "$results/$host-build.log" \
    bash -c "cd '$dir' && npm run build" || continue
  step "[$host] bundle size" "$results/$host-bundle.log" \
    node "$here/measure-bundle.mjs" "$host" "$dir/$(assets_for "$host")" "$results/bundle-size.json"
  cat "$results/$host-bundle.log"

  if [[ $runner_ready -eq 0 ]]; then
    step "playwright runner install" "$results/runner-install.log" setup_runner || continue
    runner_ready=1
  fi
  step "[$host] playwright smoke" "$results/$host-smoke.log" \
    env CONSUMER_HOST="$host" CONSUMER_DIR="$dir" CONSUMER_PORT="$(port_for "$host")" \
    CONSUMER_SERVE="$(serve_cmd_for "$host")" CONSUMER_RESULTS="$results" \
    bash -c "cd '$runner' && npx playwright test"
  grep -E '✓|✘|passed|failed|flaky' "$results/$host-smoke.log" || true
done

if [[ -f "$results/bundle-size.json" ]]; then
  if [[ $update_baseline -eq 1 ]]; then
    cp "$results/bundle-size.json" "$baseline"
    echo "bundle-size baseline updated: $baseline"
  elif [[ -f "$baseline" ]]; then
    node -e '
      const fs = require("fs"), [cur, base] = process.argv.slice(1).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
      const pct = (a, b) => (b ? `${(((a - b) / b) * 100).toFixed(1)}%` : "n/a");
      for (const [host, m] of Object.entries(cur)) {
        const b = base[host]; if (!b) continue;
        for (const k of ["js", "css"]) {
          console.log(`${host} designer ${k} gzip: ${m.designer[k].gzip} vs baseline ${b.designer[k].gzip} (${pct(m.designer[k].gzip, b.designer[k].gzip)})`);
        }
      }
    ' "$results/bundle-size.json" "$baseline"
  fi
fi

echo
echo "Summary (logs in $results):"
printf '  %s\n' "${summary[@]}"
exit $failed
