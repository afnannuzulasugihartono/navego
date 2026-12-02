# @last-edited: 2026-12-02 UTC+7.
# @title: the agent installs the extension itself, on the everyday browser, with no person at the keyboard.
# @state: the measurement behind the release that carries it; every number here was read on the owner's machine on 2026-12-02.
# @dependencies: the bridge pairing answer (1.8.2) and the published CRX 1.8.2.

# WHAT WAS MEASURED

- **Chrome 153 answers the browser-level CDP method `Extensions.loadUnpacked`.** The protocol of the running browser lists the `Extensions` domain with `loadUnpacked`, `getExtensions`, `uninstall` and the storage methods. Calling `Extensions.loadUnpacked` with the staged build returned `Navego 1.8.2` under the extension id `ofgemipoobcnbjkfanmofjbdonjapmgl`, read back through `Extensions.getExtensions`.
- **The extension paired itself and the agent drove it.** After the CDP install the bridge listed a second device (`agent-cft`, extension 1.8.2) and `navego call browser_list_tabs` answered with that browser's tabs. No popup, no dashboard, no click.
- **`navego install` now does that by itself.** The command stages the verified build, starts the everyday browser with a remote debugging port and an agent-owned profile, calls the CDP method, and prints what happened: `installed Navego 1.8.2 (ofgemipoobcnbjkfanmofjbdonjapmgl) over the debugging protocol with no clicks`.
- **The roads that do not work on an ordinary personal machine, with the source.** Chrome removed `--load-extension` from branded builds in 137 and hardcoded the block in 142, so the flag and its `--disable-features=DisableLoadExtensionCommandLineSwitch` escape hatch are both dead on Chrome 153; the enterprise policy definition states that extensions outside the Chrome Web Store can only be force installed on a device joined to an AD domain, joined to Azure AD, or enrolled in Chrome Enterprise Core; the Windows registry external-extension route installs the extension and then disables it with `DISABLE_NOT_VERIFIED` (256), which is a dead extension rather than a working one.
- **A copied profile keeps its cookie rows on disk and loses them on open.** The owner's profile copy carried 76 `google.com` cookie rows and 1.401 rows in total; Chrome opened the copied profile and wrote 9 rows with none of them from Google, and Drive answered with its sign-in page. The cookie encryption is bound to the machine and the browser that wrote it, so a copied profile is not a session.
- **Edge 158 still honours `--load-extension`,** and it carries the same CDP `Extensions` domain; it is the fallback the install uses when Chrome is absent.

# WHAT THIS COSTS THE READER

Nothing to read and nothing to set. `navego install` installs the extension and starts the browser; the extension pairs itself from the bridge. The browser the agent installs runs on an agent-owned profile, so it starts without the person's sessions; the person's daily browser keeps driving the pages that need their login, and the agent-installed browser is the one that is available without a person at the keyboard.

# WHAT IS STILL HUMAN

Publishing to the Chrome Web Store still needs a developer account, and on an unmanaged Windows machine a store install still asks the person to enable it. Nothing in this measurement changes that, and the install does not pretend otherwise: the policy failure is printed as a failure.

# THE RE-PIN

The public-surface pins in tests/helpers/boundary-locks.ts were re-pinned on 2026-12-02: that release moved the version constants and nothing about the public contract moved with them. The reason for the re-pin lives in the release note and in the commit that carries it, because that file carries no comment.
