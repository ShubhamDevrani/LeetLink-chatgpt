# LeetLink

A Chrome extension for turning coding results into editable captions and share cards.

## Browser verification

Use Node 24 and Python 3.12. Run these commands from the project root.

```sh
node build.mjs
python -m pip install playwright==1.55.0
python -m playwright install chromium
python tests/browser.py
python tests/browser.py --offline
```

The browser tests start a fresh profile and intercept requests to supply synthetic fixtures. They do not sign in, submit code or publish. The first checks detection with a controlled page. The second checks the packaged offline editor. Use the workflow results for actual pass or failure evidence.

## Try the offline version

Load the generated `unpacked` folder through Chrome’s extension developer mode. Create a result, check the caption and export the card. Publishing is manual. The offline build only requests local storage.

This repository excludes the LinkedIn service and all credentials. Browser tests do not verify LinkedIn publishing or live LeetCode compatibility.
