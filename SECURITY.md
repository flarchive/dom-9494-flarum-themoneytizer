# Security policy

Use the latest maintained release. Report suspected security issues privately to the repository maintainer, using GitHub private vulnerability reporting if enabled. If it is unavailable, contact the maintainer privately through an established channel; do not disclose exploit details in public issues. Never send credentials, session cookies, database dumps or real TCF strings.

## Trust boundaries

The CMP HTML field inserts administrator-provided code directly into the forum head. Only trusted forum administrators should manage extension settings. Paste only verified official CMP code; treat access to that setting as code execution access to the forum frontend. The extension also executes third-party advertising scripts in the document. These scripts are not sandboxed by the extension. Keep your CMP and ad provider configuration current and confirm their consent and dynamic-tag behavior before enabling advertising. The extension is not a privacy or security certification.
