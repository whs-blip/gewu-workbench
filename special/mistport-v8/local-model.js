// Pure offline package inside Gewu Studio portal: cloud/CDN weights are intentionally disabled.
self.onmessage = () => {
  postMessage({ type: 'error' });
};
