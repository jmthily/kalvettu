"use client";

import Image from "next/image";
import {
  PORTRAIT_SIZE_OPTIONS,
  normalizePortraitSize,
  type PortraitSize,
} from "@/lib/portrait-size";
import {
  PORTRAIT_BACKDROP_OPTIONS,
  PORTRAIT_FRAME_STYLE_OPTIONS,
  PORTRAIT_GARLAND_STYLE_OPTIONS,
  PORTRAIT_GESTURE_OPTIONS,
  PORTRAIT_SHAPE_OPTIONS,
  type PortraitBackdrop,
  type PortraitFrameStyle,
  type PortraitGarlandStyle,
  type PortraitGesturePlacement,
  type PortraitShape,
} from "@/lib/portrait-cover";
import { OptionFieldset } from "@/components/ui/OptionFieldset";
import type { Memorial } from "@/lib/types";
import type { Dispatch, SetStateAction } from "react";

export type PortraitStyleState = {
  size: PortraitSize;
  shape: PortraitShape;
  frameStyle: PortraitFrameStyle;
  garlandStyle: PortraitGarlandStyle;
  richDecor: boolean;
  backdrop: PortraitBackdrop;
  gesturePlacement: PortraitGesturePlacement;
  bottomFlowers: boolean;
  scalePct: number;
};

export type PortraitStyleSetters = {
  setSize: Dispatch<SetStateAction<PortraitSize>>;
  setShape: Dispatch<SetStateAction<PortraitShape>>;
  setFrameStyle: Dispatch<SetStateAction<PortraitFrameStyle>>;
  setGarlandStyle: Dispatch<SetStateAction<PortraitGarlandStyle>>;
  setRichDecor: Dispatch<SetStateAction<boolean>>;
  setBackdrop: Dispatch<SetStateAction<PortraitBackdrop>>;
  setGesturePlacement: Dispatch<SetStateAction<PortraitGesturePlacement>>;
  setBottomFlowers: Dispatch<SetStateAction<boolean>>;
  setScalePct: Dispatch<SetStateAction<number>>;
};

export type EditPortraitSectionProps = {
  memorial: Memorial;
  photoUploading: boolean;
  handlePhotoChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  style: PortraitStyleState;
  setters: PortraitStyleSetters;
  canPortraitDecor?: boolean;
};

export function EditPortraitSection({
  memorial,
  photoUploading,
  handlePhotoChange,
  style,
  setters,
  canPortraitDecor = true,
}: EditPortraitSectionProps) {
  return (
    <div className="space-y-4 border-b border-stone-100 pb-5">
      <p className="text-sm font-medium text-stone-700">Profile photo</p>
      <div className="flex items-center gap-4">
        {memorial.profilePhotoUrl ? (
          <div className="h-20 w-20 overflow-hidden rounded-full border-2 border-gold-200">
            <Image
              src={memorial.profilePhotoUrl}
              alt={memorial.fullName}
              width={80}
              height={80}
              className="h-full w-full object-cover"
              unoptimized
            />
          </div>
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-maroon-100 font-serif text-2xl text-maroon-700">
            {memorial.fullName.charAt(0)}
          </div>
        )}
        <div>
          <label className="inline-block cursor-pointer rounded-lg border border-stone-300 px-4 py-2 text-sm text-stone-700 hover:bg-cream-50">
            {photoUploading ? "Uploading…" : "Upload photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              disabled={photoUploading}
              onChange={handlePhotoChange}
            />
          </label>
          <p className="mt-2 text-xs text-stone-500">
            JPEG, PNG, WebP or GIF
          </p>
        </div>
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="portrait_size"
          className="block text-sm font-medium text-stone-700"
        >
          Memorial photo size on public page
        </label>
        <select
          id="portrait_size"
          value={style.size}
          onChange={(e) =>
            setters.setSize(normalizePortraitSize(e.target.value))
          }
          className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-stone-900"
        >
          {PORTRAIT_SIZE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <p className="text-xs text-stone-500">
          Half A3 is about 21 cm across. Smaller sizes work better on
          phones; the page still scales down on narrow screens.
        </p>
      </div>

      <div className="space-y-4 border-t border-stone-100 pt-4">
        <div>
          <p className="text-sm font-medium text-stone-700">
            Cover photo style
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Saved with the memorial when you click Save changes below.
          </p>
        </div>

        <OptionFieldset
          legend="Shape"
          name="portrait_shape"
          value={style.shape}
          options={PORTRAIT_SHAPE_OPTIONS}
          onChange={setters.setShape}
        />
        {canPortraitDecor ? (
          <>
        <OptionFieldset
          legend="Photo frame"
          name="portrait_frame_style"
          value={style.frameStyle}
          options={PORTRAIT_FRAME_STYLE_OPTIONS}
          onChange={setters.setFrameStyle}
        />
        <OptionFieldset
          legend="Flower garland"
          name="portrait_garland_style"
          value={style.garlandStyle}
          options={PORTRAIT_GARLAND_STYLE_OPTIONS}
          onChange={setters.setGarlandStyle}
        />

        <label className="flex cursor-pointer items-start gap-2 text-sm text-stone-700">
          <input
            type="checkbox"
            className="mt-1"
            checked={style.richDecor}
            onChange={(e) => setters.setRichDecor(e.target.checked)}
          />
          <span>
            <span className="font-medium">
              Photo-real garland &amp; taller lamps
            </span>
            <span className="mt-0.5 block text-xs text-stone-500">
              Use richer flower and brass lamp images instead of simple
              drawings
            </span>
          </span>
        </label>

        <OptionFieldset
          legend="Background"
          name="portrait_backdrop"
          value={style.backdrop}
          options={PORTRAIT_BACKDROP_OPTIONS}
          onChange={setters.setBackdrop}
        />
        <OptionFieldset
          legend="Care gestures"
          name="portrait_gesture_placement"
          value={style.gesturePlacement}
          options={PORTRAIT_GESTURE_OPTIONS}
          onChange={setters.setGesturePlacement}
        />
        <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs text-stone-700">
          <input
            type="checkbox"
            checked={style.bottomFlowers}
            onChange={(e) => setters.setBottomFlowers(e.target.checked)}
            className="rounded border-stone-300 text-maroon-700"
          />
          Show bunch of flowers at bottom of frame
        </label>
          </>
        ) : (
          <p className="text-xs text-stone-500">
            Portrait frame, garland, and décor need the Family or Kalvettu
            package.
          </p>
        )}
        <label className="mt-3 block text-xs text-stone-700">
          Fine-tune portrait size ({style.scalePct}%)
          <div className="mt-1 flex items-center gap-3">
            <input
              type="range"
              min={50}
              max={130}
              step={5}
              value={style.scalePct}
              onChange={(e) => setters.setScalePct(Number(e.target.value))}
              className="w-48 accent-maroon-700"
            />
            <span className="text-xs font-medium text-maroon-900">
              {style.scalePct}%
            </span>
            {style.scalePct !== 100 && (
              <button
                type="button"
                onClick={() => setters.setScalePct(100)}
                className="text-xs text-stone-500 underline"
              >
                Reset
              </button>
            )}
          </div>
        </label>
      </div>
    </div>
  );
}
