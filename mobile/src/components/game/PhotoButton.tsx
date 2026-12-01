/**
 * PhotoButton
 *
 * Adds or replaces a game's mat photo: camera or library, downscaled on the
 * device to max 1600 px JPEG (the API takes up to 4 MB), then uploaded.
 * Without a photo it is the design's dashed "Add a photo" tile, otherwise a
 * button.
 *
 * Data: POST /api/v1/games/{id}/photo (multipart)
 */
import { useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { ApiError, upload } from "@/api/client";
import { useT } from "@/lib/i18n";
import { Button, PressableScale } from "@/components/ui";
import { colors, fonts, goldA } from "@/theme";

const MAX_SIDE = 1600;

export function PhotoButton({ gameId, hasPhoto, onUploaded }: { gameId: string; hasPhoto: boolean; onUploaded: (photoPath: string | null) => void }) {
  const { t } = useT();
  const [busy, setBusy] = useState(false);

  async function pick(source: "camera" | "library") {
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return;
    }
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 1 };
    const res = source === "camera" ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;

    setBusy(true);
    try {
      const ctx = ImageManipulator.manipulate(asset.uri);
      if (Math.max(asset.width, asset.height) > MAX_SIDE) ctx.resize(asset.width >= asset.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
      const image = await ctx.renderAsync();
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.82 });

      const form = new FormData();
      // React Native's FormData takes a { uri, name, type } file descriptor.
      form.append("photo", { uri: saved.uri, name: "mat.jpg", type: "image/jpeg" } as unknown as Blob);
      const out = await upload<{ photoPath: string | null }>(`/games/${gameId}/photo`, form);
      onUploaded(out.photoPath);
    } catch (e) {
      Alert.alert(e instanceof ApiError ? (e.status === 0 ? t.app.offline : e.message) : t.errors.uploadFailed);
    } finally {
      setBusy(false);
    }
  }

  function choose() {
    Alert.alert(hasPhoto ? t.game.changePhoto : t.game.addPhoto, undefined, [
      { text: t.app.takePhoto, onPress: () => void pick("camera") },
      { text: t.app.choosePhoto, onPress: () => void pick("library") },
      { text: t.game.cancel, style: "cancel" },
    ]);
  }

  if (hasPhoto) return <Button label={busy ? t.app.uploading : t.game.changePhoto} kind="outline" loading={busy} onPress={choose} />;
  // No photo yet: the dashed "Add a photo" tile from the design (GameDetail).
  return (
    <PressableScale onPress={choose} disabled={busy} accessibilityRole="button" style={styles.add}>
      <View style={styles.addIcon}>
        {busy ? (
          <ActivityIndicator color={colors.gold} />
        ) : (
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.gold} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M4 8h3l2-3h6l2 3h3v11H4z" />
            <Circle cx={12} cy={13} r={3.5} />
          </Svg>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.addText}>{busy ? t.app.uploading : t.game3.addPhoto}</Text>
        <Text style={styles.addSub}>{t.game3.addPhotoSub}</Text>
      </View>
      <Text style={styles.plus}>+</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  add: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 14, borderRadius: 18, borderWidth: 1.5, borderStyle: "dashed", borderColor: colors.lineStrong },
  addIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: goldA(0.1), alignItems: "center", justifyContent: "center" },
  addText: { fontFamily: fonts.bodySemi, fontSize: 16, color: colors.cream },
  addSub: { fontFamily: fonts.body, fontSize: 13, color: colors.muted },
  plus: { fontFamily: fonts.bodySemi, fontSize: 20, color: colors.gold },
});
