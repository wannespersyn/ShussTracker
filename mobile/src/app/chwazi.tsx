/**
 * Chwazi — Route: /chwazi
 *
 * Chwazi now lives in the Log tab's teams step (shuffle, balance by Elo or
 * fingers on the screen), like the website. Old links land on the Log tab.
 */
import { Redirect } from "expo-router";

export default function ChwaziScreen() {
  return <Redirect href="/log" />;
}
