// The light pink "pencil sketch" line drawn around things you can click (see .hotspot in room-ui.css).
// Two slightly wobbly copies of the outline are drawn on top of each other, then given a grainy pencil texture.
export const PENCIL_DEFS = `
  <defs>
    <filter id="pencil" x="-20%" y="-20%" width="140%" height="140%">
      <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="2" result="wobble1"/>
      <feDisplacementMap in="SourceGraphic" in2="wobble1" scale="8" xChannelSelector="R" yChannelSelector="G" result="line1"/>
      <feTurbulence type="fractalNoise" baseFrequency="0.026" numOctaves="2" seed="9" result="wobble2"/>
      <feDisplacementMap in="SourceGraphic" in2="wobble2" scale="11" xChannelSelector="G" yChannelSelector="R" result="line2"/>
      <feFlood flood-color="#e58fb5" flood-opacity="0.55"/>
      <feComposite in2="line2" operator="in" result="line2faint"/>
      <feMerge result="lines"><feMergeNode in="line2faint"/><feMergeNode in="line1"/></feMerge>
      <feTurbulence type="fractalNoise" baseFrequency="0.55" numOctaves="2" seed="4" result="grain"/>
      <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -1.1 1.45" result="grainMask"/>
      <feComposite in="lines" in2="grainMask" operator="in"/>
    </filter>
  </defs>`;
