// Picking a photo from the phone's library, ready to upload.
//
// Phone camera photos can be 5-15 MB, near or over the backend's 10 MB limit (AUD-51),
// and Android often doesn't report the size so we can't warn first. So every
// photo is shrunk on the phone before uploading: smaller and faster to send.

import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Platform } from "react-native";

import { MAX_IMAGE_BYTES } from "./config";

export type PickedPhoto = { uri: string; mimeType: string };
export type PickResult = { photo: PickedPhoto } | { error: string } | { cancelled: true };

// aspect: [1, 1] for a square crop (profile pictures), [16, 9] for posters.
// maxSide: the longest side after shrinking, in pixels.
export async function pickPhoto(aspect: [number, number], maxSide = 1280): Promise<PickResult> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect,
    quality: 0.8,
  });
  if (result.canceled) return { cancelled: true };
  const asset = result.assets[0];

  // In the browser, files are usually small already. Any picture type is fine.
  if (Platform.OS === "web") {
    if (asset.fileSize && asset.fileSize > MAX_IMAGE_BYTES) {
      return { error: "That photo is too big. Choose one under 10 MB." };
    }
    return { photo: { uri: asset.uri, mimeType: asset.mimeType ?? "image/jpeg" } };
  }

  // On a phone: shrink and save as JPEG, whatever the original was (HEIC, PNG, ...).
  try {
    const context = ImageManipulator.manipulate(asset.uri);
    if (Math.max(asset.width, asset.height) > maxSide) {
      context.resize(asset.width >= asset.height ? { width: maxSide } : { height: maxSide });
    }
    const image = await context.renderAsync();
    const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.75 });
    return { photo: { uri: saved.uri, mimeType: "image/jpeg" } };
  } catch {
    // Couldn't shrink it (an unusual format?). Send the original and let the server decide.
    return { photo: { uri: asset.uri, mimeType: asset.mimeType ?? "image/jpeg" } };
  }
}
