// Shared settings, used by index.html (the house) and room.html (a single room).

// The main illustration and the grid all coordinates below are measured on (its size in pixels).
window.HOUSE = { src: "house.jpg?v=3", w: 1920, h: 2500 };

//  title : name shown on hover and on the room page
//  art   : your artwork for this room. Drop the file into the rooms/ folder with this name.
//          Until the file exists, the room page shows an enlarged crop of house.jpg instead.
//  box   : [x, y, width, height] of the room inside house.jpg, on the grid above.
//          Used for the zoom animation and the placeholder crop.
//
// The order here is the order of the ← → arrows on the room page.
window.ROOMS = {
  studio:  { title: "The Studio",       art: "rooms/studio.jpg",  box: [500, 1245, 465, 175] },
  living:  { title: "The Living Room",  art: "rooms/living.jpg",  box: [960, 1245, 455, 175] },
  bedroom: { title: "The Bedroom",      art: "rooms/bedroom.jpg", box: [330, 1450, 450, 320] },
  library: { title: "The Library",      art: "rooms/library.jpg", box: [1130, 1450, 465, 320] },
};
