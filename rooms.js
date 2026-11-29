// Shared room list, used by index.html (the house) and room.html (a single room).
//
//  title : name shown on hover and on the room page
//  art   : your artwork for this room. Drop the file into the rooms/ folder with this name.
//          Until the file exists, the room page shows an enlarged crop of house.jpg instead.
//  box   : [x, y, width, height] of the room inside house.jpg (measured on a 2000×1125 grid).
//          Used for the zoom animation and the placeholder crop.
//
// The order here is the order of the ← → arrows on the room page.
window.ROOMS = {
  tree:    { title: "The Mango Tree",   art: "rooms/tree.jpg",    box: [30, 10, 500, 840] },
  upLeft:  { title: "Upstairs Bedroom", art: "rooms/upLeft.jpg",  box: [505, 270, 495, 245] },
  upRight: { title: "Upstairs Studio",  art: "rooms/upRight.jpg", box: [995, 270, 500, 245] },
  left:    { title: "The Sitting Room", art: "rooms/left.jpg",    box: [335, 480, 470, 355] },
  porch:   { title: "The Front Porch",  art: "rooms/porch.jpg",   box: [790, 360, 420, 450] },
  right:   { title: "The Kitchen",      art: "rooms/right.jpg",   box: [1195, 480, 470, 355] },
  hedge:   { title: "The Hedge Garden", art: "rooms/hedge.jpg",   box: [780, 780, 440, 145] },
  gazebo:  { title: "The Gazebo",       art: "rooms/gazebo.jpg",  box: [1360, 720, 470, 395] },
};
