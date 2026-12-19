# One-time notices (19 December 2026). A change people need to hear about is shown once on each
# computer, as a desktop notification that stays on screen until it is closed by hand: critical
# urgency, which the Omarchy shell (and most notification daemons) never time out. Sourced by
# install.sh and install-app.sh after an install or update. A computer that has seen a notice keeps a
# stamp in <state>/neuronet/notices/<id>. If the notification can't be sent (no desktop session),
# nothing is stamped, so the notice shows after the next update instead.
notices_dir="${XDG_STATE_HOME:-$HOME/.local/state}/neuronet/notices"
# The notification server is the top bar, and an update can restart it more than once (19 Dec 2026,
# Cam's PC: a notice sent mid-update was closed by a restart 14 seconds later). So each notice is sent
# by a helper in the background, once the server has kept the same process for 10 seconds (at most
# 2 minutes' wait); a <id>.pending file stops a second update in the meantime sending it twice.
notice() {  # id, title, body
  [ -e "$notices_dir/$1" ] && return 0
  command -v notify-send >/dev/null 2>&1 || return 0
  mkdir -p "$notices_dir"
  local pend="$notices_dir/$1.pending"
  [ -f "$pend" ] && kill -0 "$(cat "$pend" 2>/dev/null)" 2>/dev/null && return 0
  NOTICE_WAIT="${NOTICE_WAIT:-120}" NOTICE_STEADY="${NOTICE_STEADY:-10}" setsid -f bash -c '
    dir=$1 id=$2; echo $$ > "$dir/$id.pending"; trap "rm -f \"$dir/$id.pending\"" EXIT
    server() { busctl --user --timeout=1s status org.freedesktop.Notifications 2>/dev/null | sed -n "s/^PID=//p"; }
    last="" steady=0
    for _ in $(seq 1 "$NOTICE_WAIT"); do
      now=$(server)
      if [ -n "$now" ] && [ "$now" = "$last" ]; then steady=$((steady + 1)); else steady=0; last=$now; fi
      [ "$steady" -ge "$NOTICE_STEADY" ] && break
      sleep 1
    done
    notify-send -a NeuroNet -u critical -t 0 -i dialog-information "$3" "$4" 2>/dev/null \
      && date -Iseconds > "$dir/$id"
  ' notice "$notices_dir" "$1" "$2" "$3" >/dev/null 2>&1 </dev/null
  say "The notice \"$2\" will show in a moment, and stay until it's closed."
}

# 1.0.203: Money left NeuroNet for Cashbox, its own app (only where Cashbox is installed)
if [ -f "${CASHBOX_DIR:-$HOME/Work/Cashbox}/cashbox.py" ]; then
  notice money-is-cashbox "NeuroNet: Money is now Cashbox" \
"Money has left NeuroNet and is now its own app, Cashbox. Your bills, income and savings are all there, nothing was lost.

Open it with Super+Alt+C or from the app launcher. Close and reopen NeuroNet to finish the change.

Close this notice when you've read it."
fi
