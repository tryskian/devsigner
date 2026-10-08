#!/bin/zsh
set -eu

script_dir="${0:a:h}"
devsigner_repo="${DEVSIGNER_REPO:-${script_dir:h}}"
devsigner_port="${DEVSIGNER_PORT:-4349}"
state_dir="${DEVSIGNER_STATE_DIR:-/Users/tryskian/Library/Application Support/Codex/devsigner}"
launch_label="${DEVSIGNER_LAUNCH_LABEL:-com.tryskian.devsigner.${devsigner_port}}"
health_url="http://127.0.0.1:${devsigner_port}/health"
loader_url="http://127.0.0.1:${devsigner_port}/"
pid_file="${state_dir}/server.pid"
log_file="${state_dir}/server.log"

healthy_devsigner() {
  local response
  response="$(curl --silent --show-error --max-time 2 "${health_url}" 2>/dev/null || true)"
  [[ "${response}" == *'"service":"devsigner"'* ]]
}

listener_pid() {
  lsof -tiTCP:"${devsigner_port}" -sTCP:LISTEN 2>/dev/null | head -n 1
}

if healthy_devsigner; then
  print -r -- "status=reused"
  print -r -- "pid=$(listener_pid)"
  print -r -- "url=${health_url}"
  print -r -- "loader=${loader_url}"
  print -r -- "log=${log_file}"
  exit 0
fi

current_pid="$(listener_pid)"
if [[ -n "${current_pid}" ]]; then
  print -u2 -r -- "status=conflict"
  print -u2 -r -- "port=${devsigner_port}"
  print -u2 -r -- "pid=${current_pid}"
  print -u2 -r -- "reason=listener_does_not_identify_as_devsigner"
  exit 1
fi

mkdir -p "${state_dir}"
npm_path="$(command -v npm)"
node_bin_dir="${npm_path:h}"

if /bin/launchctl print "gui/$(id -u)/${launch_label}" >/dev/null 2>&1; then
  /bin/launchctl remove "${launch_label}"
fi

/bin/launchctl submit \
  -l "${launch_label}" \
  -o "${log_file}" \
  -e "${log_file}" \
  -- /usr/bin/env \
    PATH="${node_bin_dir}:/usr/bin:/bin:/usr/sbin:/sbin" \
    DEVSIGNER_PORT="${devsigner_port}" \
    "${npm_path}" --prefix "${devsigner_repo}" run dev

attempt=1
while (( attempt <= 30 )); do
  if healthy_devsigner; then
    started_pid="$(listener_pid)"
    print -r -- "${started_pid}" >"${pid_file}"
    print -r -- "status=started"
    print -r -- "pid=${started_pid}"
    print -r -- "url=${health_url}"
    print -r -- "loader=${loader_url}"
    print -r -- "log=${log_file}"
    exit 0
  fi
  sleep 0.2
  attempt=$((attempt + 1))
done

/bin/launchctl remove "${launch_label}" 2>/dev/null || true
print -u2 -r -- "status=error"
print -u2 -r -- "reason=devsigner_failed_health_check"
print -u2 -r -- "log=${log_file}"
exit 1
