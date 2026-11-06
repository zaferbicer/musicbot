export function toYouTubeEmbed(url: string) {
  const parsed = new URL(url);
  const id = parsed.hostname.includes('youtu.be')
    ? parsed.pathname.slice(1)
    : parsed.searchParams.get('v') ?? parsed.pathname.split('/').pop();
  return `https://www.youtube.com/embed/${id}?enablejsapi=1&playsinline=1&autoplay=0`;
}
