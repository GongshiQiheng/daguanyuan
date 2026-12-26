import type {Plugin} from 'vite';

// The inline opening and the link to full text must paint even if the JS or
// stylesheet is slow. React activates the same preloaded request before mount.
export function gardenArrival():Plugin{
  return {
    name:'garden-nonblocking-opening',
    apply:'build',
    transformIndexHtml:{
      order:'post',
      handler(html){
        const opening=html.replace(/<link rel="stylesheet"([^>]*?)>/g,
          '<link rel="preload" as="style" data-entry-theme fetchpriority="high"$1>');
        if(!opening.includes('data-entry-theme'))throw Error('Missing entry stylesheet');
        return opening;
      },
    },
  };
}
