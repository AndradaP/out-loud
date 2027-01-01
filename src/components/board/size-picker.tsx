import { ALargeSmall } from "lucide-react";
import { useRef, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Slider } from "@/components/ui/slider";
import { writingRoom } from "@/lib/board/fit";
import { MAX_TEXT_SIZE, MIN_TEXT_SIZE } from "@/lib/board/geometry";
import type { ShapeElement, TextElement } from "@/lib/board/types";

import { ToolButton } from "./tool-button";

const STEPS = 100;

/** Slides the writing smaller or bigger. In a shape, only as big as the shape has room for. */
export function SizePicker({
  element,
  onSize,
}: {
  element: TextElement | ShapeElement;
  /** `continued` while the same slide goes on, so that undo takes it back in one go. */
  onSize: (size: number, continued: boolean) => void;
}) {
  const [range, setRange] = useState({ min: MIN_TEXT_SIZE, max: MAX_TEXT_SIZE });
  const [step, setStep] = useState(0);
  const sliding = useRef(false);

  const open = () => {
    const room = element.type === "shape" ? writingRoom(element.id) : null;
    const size = room?.shown ?? element.size;
    const min = Math.min(MIN_TEXT_SIZE, size);
    const max = Math.max(min + 1, room?.most ?? MAX_TEXT_SIZE);
    setRange({ min, max });
    // Every step makes the same difference to the eye, for small and big writing alike.
    setStep(Math.round((STEPS * Math.log(size / min)) / Math.log(max / min)));
    sliding.current = false;
  };

  return (
    <Popover onOpenChange={(opening) => opening && open()}>
      <PopoverTrigger asChild>
        <ToolButton icon={ALargeSmall} label="Size" />
      </PopoverTrigger>
      <PopoverContent className="flex w-72 items-center gap-3 rounded-2xl px-4 py-3 shadow-soft">
        <span aria-hidden="true" className="text-sm font-medium text-muted-foreground">
          A
        </span>
        <Slider
          thumbLabel="Text size"
          className="h-9"
          max={STEPS}
          value={[step]}
          onValueChange={([value = 0]) => {
            setStep(value);
            const { min, max } = range;
            const size = min * (max / min) ** (value / STEPS);
            onSize(Math.floor(size * 10) / 10, sliding.current);
            sliding.current = true;
          }}
          onValueCommit={() => {
            sliding.current = false;
          }}
        />
        <span aria-hidden="true" className="text-2xl font-medium text-muted-foreground">
          A
        </span>
      </PopoverContent>
    </Popover>
  );
}
