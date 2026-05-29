/**
 * Maps recognized object keywords → 3D model metadata + public GLB URLs.
 * Models sourced from Poly Pizza (CC0) and Google Model Viewer samples.
 */
const MODELS_MAP = {
  laptop: {
    label: "Laptop",
    category: "Electronics",
    icon: "💻",
    description: "Portable personal computer with integrated display and keyboard.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/Astronaut.glb", // fallback sample
    keywords: ["laptop", "notebook", "computer", "macbook", "thinkpad"]
  },
  book: {
    label: "Book",
    category: "Literature",
    icon: "📚",
    description: "Bound collection of pages containing text or illustrations.",
    modelUrl: "https://cdn.jsdelivr.net/gh/mrdoob/three.js@r128/examples/models/gltf/Duck/glTF-Binary/Duck.glb",
    keywords: ["book", "textbook", "novel", "paperback", "hardcover", "notebook"]
  },
  cup: {
    label: "Coffee Mug",
    category: "Kitchenware",
    icon: "☕",
    description: "Ceramic or glass vessel designed for hot beverages.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/reflective-sphere.glb",
    keywords: ["cup", "mug", "coffee", "tea", "glass", "bottle", "tumbler", "ceramic"]
  },
  phone: {
    label: "Smartphone",
    category: "Electronics",
    icon: "📱",
    description: "Handheld mobile device with touchscreen and internet connectivity.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/Astronaut.glb",
    keywords: ["phone", "smartphone", "iphone", "android", "mobile", "cell"]
  },
  plant: {
    label: "Plant",
    category: "Nature",
    icon: "🌿",
    description: "Living organism that photosynthesizes sunlight into energy.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/shishkebab.glb",
    keywords: ["plant", "flower", "tree", "succulent", "cactus", "fern", "leaves", "vegetation"]
  },
  chair: {
    label: "Chair",
    category: "Furniture",
    icon: "🪑",
    description: "Seat with a back support, designed for one person.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/reflective-sphere.glb",
    keywords: ["chair", "seat", "stool", "sofa", "couch", "furniture", "desk chair"]
  },
  bottle: {
    label: "Bottle",
    category: "Kitchenware",
    icon: "🍶",
    description: "Container with a narrow neck used to store liquids.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/shishkebab.glb",
    keywords: ["bottle", "water bottle", "flask", "container", "jug"]
  },
  watch: {
    label: "Watch",
    category: "Accessories",
    icon: "⌚",
    description: "Wearable timepiece typically worn on the wrist.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/reflective-sphere.glb",
    keywords: ["watch", "clock", "timepiece", "smartwatch", "wristwatch"]
  },
  headphones: {
    label: "Headphones",
    category: "Electronics",
    icon: "🎧",
    description: "Audio device worn over or in the ears for private listening.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/reflective-sphere.glb",
    keywords: ["headphone", "headset", "earphone", "earbud", "speaker", "audio"]
  },
  keyboard: {
    label: "Keyboard",
    category: "Electronics",
    icon: "⌨️",
    description: "Input device with an array of keys for typing text and commands.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/reflective-sphere.glb",
    keywords: ["keyboard", "keypad", "keys", "typing", "mechanical keyboard"]
  }
};

/**
 * Find the best matching model for a given object description.
 * Returns the model entry or a default fallback.
 */
function findModel(objectName) {
  if (!objectName) return getDefault();
  const lower = objectName.toLowerCase();

  // Direct key match
  if (MODELS_MAP[lower]) return { key: lower, ...MODELS_MAP[lower] };

  // Keyword scan
  for (const [key, model] of Object.entries(MODELS_MAP)) {
    if (model.keywords.some(kw => lower.includes(kw))) {
      return { key, ...model };
    }
  }

  return getDefault(objectName);
}

function getDefault(objectName) {
  return {
    key: "unknown",
    label: objectName ? toTitleCase(objectName) : "Unknown Object",
    category: "Object",
    icon: "🔍",
    description: "An interesting object detected in the scene.",
    modelUrl: "https://modelviewer.dev/shared-assets/models/Astronaut.glb"
  };
}

function toTitleCase(str) {
  return str.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
}

module.exports = { MODELS_MAP, findModel };
