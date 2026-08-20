import { useRef, useState } from "react";
import type { Table } from "../types";
import TableCard from "./TableCard";

const TABLE_WIDTH_PX = 140;
const TABLE_HEIGHT_PX = 100;
const CLICK_THRESHOLD_PX = 6;

interface Props {
  tables: Table[];
  onTableClick: (table: Table) => void;
  onTableMove: (tableId: number, x: number, y: number) => void;
}

interface DragState {
  tableId: number;
  startClientX: number;
  startClientY: number;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  moved: boolean;
}

export default function FloorPlan({ tables, onTableClick, onTableMove }: Props) {
  const floorRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);

  const clamp = (value: number, min: number, max: number) =>
    Math.min(Math.max(value, min), max);

  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    table: Table
  ) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({
      tableId: table.id,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: table.position_x,
      startY: table.position_y,
      currentX: table.position_x,
      currentY: table.position_y,
      moved: false,
    });
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!drag || !floorRef.current) return;

    const rect = floorRef.current.getBoundingClientRect();
    const deltaXPx = e.clientX - drag.startClientX;
    const deltaYPx = e.clientY - drag.startClientY;

    if (
      !drag.moved &&
      Math.hypot(deltaXPx, deltaYPx) < CLICK_THRESHOLD_PX
    ) {
      return;
    }

    const deltaXPercent = (deltaXPx / rect.width) * 100;
    const deltaYPercent = (deltaYPx / rect.height) * 100;

    const halfWidthPercent = (TABLE_WIDTH_PX / 2 / rect.width) * 100;
    const halfHeightPercent = (TABLE_HEIGHT_PX / 2 / rect.height) * 100;

    const newX = clamp(
      drag.startX + deltaXPercent,
      halfWidthPercent,
      100 - halfWidthPercent
    );
    const newY = clamp(
      drag.startY + deltaYPercent,
      halfHeightPercent,
      100 - halfHeightPercent
    );

    setDrag({ ...drag, currentX: newX, currentY: newY, moved: true });
  };

  const handlePointerUp = (
    e: React.PointerEvent<HTMLDivElement>,
    table: Table
  ) => {
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (!drag) return;

    if (drag.moved) {
      onTableMove(table.id, drag.currentX, drag.currentY);
    } else {
      onTableClick(table);
    }
    setDrag(null);
  };

  return (
    <div className="floor-plan" ref={floorRef}>
      {tables.map((table) => {
        const isDragging = drag?.tableId === table.id;
        const x = isDragging ? drag!.currentX : table.position_x;
        const y = isDragging ? drag!.currentY : table.position_y;

        return (
          <div
            key={table.id}
            className="table-slot"
            style={{
              left: `${x}%`,
              top: `${y}%`,
              width: TABLE_WIDTH_PX,
              height: TABLE_HEIGHT_PX,
            }}
            onPointerDown={(e) => handlePointerDown(e, table)}
            onPointerMove={handlePointerMove}
            onPointerUp={(e) => handlePointerUp(e, table)}
          >
            <TableCard table={table} isDragging={isDragging} />
          </div>
        );
      })}
    </div>
  );
}
