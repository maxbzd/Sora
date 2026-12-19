// Legacy cached home pages use this entry point.
location.replace(new URL('design/'+location.search+location.hash,document.baseURI).href)
