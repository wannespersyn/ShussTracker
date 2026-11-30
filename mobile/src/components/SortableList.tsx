/**
 * SortableList
 *
 * A short list whose order you change by dragging a row's grip (canvas
 * AmSetup + TSettingsPhone: "Drag to change the order"). Built on RN's
 * PanResponder, so it needs no gesture-handler root. The parent ScrollView
 * should pass `onDragging` and turn its scrolling off while a row moves.
 *
 * Exports: SortableList
 * Notes: meant for a handful of rows of equal height (the first row's height is used).
 */
import { useLayoutEffect, useState, type ReactNode } from "react";
import { Animated, PanResponder, View, type GestureResponderHandlers, type PanResponderInstance } from "react-native";
import * as Haptics from "expo-haptics";

type Row<T> = (item: T, index: number, grip: GestureResponderHandlers, dragging: boolean) => ReactNode;

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

type Drag = { from: number; to: number } | null;

/** Holds the latest props, the row height and one PanResponder per item, outside React's render data. */
class DragController<T> {
  private items: T[] = [];
  private onChange: (next: T[]) => void = () => {};
  private onDragging?: (on: boolean) => void;
  private rowH = 0;
  private responders = new Map<T, PanResponderInstance>();

  constructor(
    private dy: Animated.Value,
    private setDrag: (fn: Drag | ((cur: Drag) => Drag)) => void,
  ) {}

  sync(items: T[], onChange: (next: T[]) => void, onDragging?: (on: boolean) => void) {
    this.items = items;
    this.onChange = onChange;
    this.onDragging = onDragging;
  }

  setRowHeight(h: number) {
    this.rowH = h;
  }

  private target(item: T, d: number) {
    const from = this.items.indexOf(item);
    return { from, to: clamp(Math.round(from + d / (this.rowH || 1)), 0, this.items.length - 1) };
  }

  private finish(item: T, d: number) {
    const { from, to } = this.target(item, d);
    this.dy.setValue(0);
    this.setDrag(null);
    this.onDragging?.(false);
    if (from < 0 || from === to) return;
    const next = [...this.items];
    next.splice(from, 1);
    next.splice(to, 0, item);
    this.onChange(next);
  }

  handlers(item: T): GestureResponderHandlers {
    let r = this.responders.get(item);
    if (!r) {
      r = PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          const from = this.items.indexOf(item);
          this.dy.setValue(0);
          this.setDrag({ from, to: from });
          this.onDragging?.(true);
          void Haptics.selectionAsync();
        },
        onPanResponderMove: (_, g) => {
          this.dy.setValue(g.dy);
          const next = this.target(item, g.dy);
          this.setDrag((cur) => (cur && cur.to === next.to ? cur : next));
        },
        onPanResponderRelease: (_, g) => this.finish(item, g.dy),
        onPanResponderTerminate: (_, g) => this.finish(item, g.dy),
      });
      this.responders.set(item, r);
    }
    return r.panHandlers;
  }
}

export function SortableList<T extends string>({ items, onChange, renderRow, onDragging }: { items: T[]; onChange: (next: T[]) => void; renderRow: Row<T>; onDragging?: (on: boolean) => void }) {
  const [drag, setDrag] = useState<Drag>(null);
  const [dy] = useState(() => new Animated.Value(0));
  const [rowHeight, setRowHeight] = useState(0);
  // Long-lived gesture state lives in a controller (not refs), so render only calls its methods.
  const [ctl] = useState(() => new DragController<T>(dy, setDrag));
  useLayoutEffect(() => {
    ctl.sync(items, onChange, onDragging);
  });

  return (
    <View>
      {items.map((item, i) => {
        const moving = drag?.from === i;
        let shift = 0;
        if (drag && !moving) {
          if (drag.from < i && i <= drag.to) shift = -rowHeight;
          else if (drag.to <= i && i < drag.from) shift = rowHeight;
        }
        return (
          <Animated.View
            key={item}
            onLayout={
              i === 0
                ? (e) => {
                    ctl.setRowHeight(e.nativeEvent.layout.height);
                    setRowHeight(e.nativeEvent.layout.height);
                  }
                : undefined
            }
            style={{ zIndex: moving ? 2 : 0, opacity: moving ? 0.9 : 1, transform: [{ translateY: moving ? dy : shift }] }}
          >
            {renderRow(item, i, ctl.handlers(item), moving)}
          </Animated.View>
        );
      })}
    </View>
  );
}
