// Subscriber planet settings. The only file to edit when going live.
window.PLANET_CONFIG = {
  channelId: 'UCki5slD1XyxJPHi2DWjMSgA',
  subscribeUrl: 'https://www.youtube.com/channel/UCki5slD1XyxJPHi2DWjMSgA?sub_confirmation=1',
  channelUrl: 'https://www.youtube.com/channel/UCki5slD1XyxJPHi2DWjMSgA',

  // Where the subscriber number comes from:
  //   'demo'    a stand-in number: demoCount below, or ?subs=123 at the end of the address
  //   'json'    reads countUrl, a small file { "subscribers": 123 } that a scheduled job keeps up to date (recommended, no key in the page)
  //   'youtube' asks the YouTube Data API from the page (needs apiKey, a browser key restricted to the site's address)
  source: 'json',
  demoCount: 37,
  countUrl: 'count.json',
  apiKey: '',
  refreshSeconds: 300,

  shardCapacity: 153,   // animals per planet; subscriber 154 spins up planet 2 (keeps the page smooth at any count)
  autoResolution: true, // lower the resolution a little when the frame rate drops under 50, raise it again when there's room
  fpsCounter: false,   // the green FPS box for testing (F key toggles it; set false for the public site; ?fps in the address still shows it)
  devPanel: false,      // the purple prototype panel (set false for the public site; ?dev in the address still shows it)
};
