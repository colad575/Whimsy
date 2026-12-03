// Shared settings, used by index.html (the house) and room.html (a single room).

// The main illustration. w/h is the grid all coordinates below are measured on
// (same shape as the image: 3840×3823 scaled down to 1932×1923).
window.HOUSE = { src: "house.jpg", w: 1932, h: 1923 };

//  title : name shown on hover and on the room page
//  art   : your artwork for this room. Drop the file into the rooms/ folder with this name.
//          Until the file exists, the room page shows an enlarged crop of house.jpg instead.
//  box   : [x, y, width, height] of the room inside house.jpg, on the grid above.
//          Used for the zoom animation and the placeholder crop.
//
// The order here is the order of the ← → arrows on the room page.
window.ROOMS = {
  upLeft:  { title: "Upstairs Bedroom", art: "rooms/upLeft.jpg",  box: [490, 1095, 480, 235] },
  upRight: { title: "Upstairs Studio",  art: "rooms/upRight.jpg", box: [965, 1095, 480, 235] },
  left:    { title: "The Bedroom",      art: "rooms/left.jpg",    box: [325, 1295, 455, 325] },
  right:   { title: "The Library",      art: "rooms/right.jpg",   box: [1160, 1295, 450, 305] },
  hedge:   { title: "The Hedge Garden", art: "rooms/hedge.jpg",   box: [755, 1600, 420, 130] },
  gazebo:  { title: "The Gazebo",       art: "rooms/gazebo.jpg",  box: [1320, 1535, 445, 375] },
};
