# Make browser login usable in a small terminal

Pi supplies a link but the dialog only displays it below the provider list. Terminal multiplexers can lack the current desktop environment, and starting a process does not confirm it opened the browser.

Keep the login actions visible while waiting. Open the Codex browser flow once when selected. Let users retry or copy the full HTTPS link using buttons or keys. Use the existing desktop session in Herdr and preserve Pi's authentication, cancellation and credential handling. Test with synthetic links and failed openers.
