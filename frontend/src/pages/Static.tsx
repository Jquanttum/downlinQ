export function About() {
  return (<><h2>About DownlinQ</h2>
    <p>Complex links. Simple downloads. DownlinQ unwraps document links hidden in browser reader extensions, viewers and redirects, verifies the real destination, and downloads it when that is allowed.</p>
    <h3>What it will not do</h3>
    <p>It does not bypass logins, subscriptions or publisher restrictions. Paywalled documents are reported as restricted or requiring authentication, and you can open them in your own browser session instead.</p>
    <h3>What works offline</h3>
    <p>URL validation, decoding, wrapper recognition, extraction, candidate ranking and local history. Verifying and downloading need a connection and the DownlinQ service.</p>
    <p><a href="#privacy">Privacy information</a></p></>);
}
export function Privacy() {
  return (<><h2>Privacy</h2>
    <ul>
      <li>No account is needed and nothing is sent to us until you press Resolve and the link is verified or downloaded.</li>
      <li>Extraction happens in your browser. For verification and download, the link you resolved is sent to the DownlinQ service, which fetches it on your behalf. Treat links containing private tokens accordingly.</li>
      <li>The service does not store documents, does not keep cookies or credentials, and does not log query strings.</li>
      <li>History and preferences are stored only on this device (IndexedDB and local storage). You can turn history off, remove entries, or clear everything in Settings and History.</li>
    </ul><p><a href="#about">Back to About</a></p></>);
}
