// Only redirect the old exhibit entrances. Saved configurations and plates still open in place.
const query = new URLSearchParams(location.search);
const legacy = /\/(?:labs\/action-to-hardware|special\/(?:blueprint-brief|yanshou-r2-unity))\/(?:index\.html)?$/.test(location.pathname);
if (legacy && location.protocol !== 'file:' && !query.has('archive') && !query.has('cfg') && !query.has('plate')) {
  location.replace('../../portal/yanshou/live.html');
}
