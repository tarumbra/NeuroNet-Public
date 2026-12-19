# One-time notices (19 December 2026). A change people need to hear about is shown once on each
# computer, as a desktop notification that stays on screen until it is closed by hand: critical
# urgency, which the Omarchy shell (and most notification daemons) never time out. Sourced by
# install.sh and install-app.sh after an install or update. A computer that has seen a notice keeps a
# stamp in <state>/neuronet/notices/<id>. If the notification can't be sent (no desktop session),
# nothing is stamped, so the notice shows after the next update instead.
notices_dir="${XDG_STATE_HOME:-$HOME/.local/state}/neuronet/notices"
notice() {  # id, title, body
  [ -e "$notices_dir/$1" ] && return 0
  command -v notify-send >/dev/null 2>&1 || return 0
  notify-send -a NeuroNet -u critical -t 0 -i dialog-information "$2" "$3" 2>/dev/null || return 0
  mkdir -p "$notices_dir" && date -Iseconds > "$notices_dir/$1"
  say "Showed the notice: $2"
}

# 1.0.203: Money left NeuroNet for Cashbox, its own app (only where Cashbox is installed)
if [ -f "${CASHBOX_DIR:-$HOME/Work/Cashbox}/cashbox.py" ]; then
  notice money-is-cashbox "NeuroNet: Money is now Cashbox" \
"Money has left NeuroNet and is now its own app, Cashbox. Your bills, income and savings are all there, nothing was lost.

Open it with Super+Alt+C or from the app launcher. Close and reopen NeuroNet to finish the change.

Close this notice when you've read it."
fi
