import { IconGripVertical } from "@tabler/icons-react";

/**
 * The grip a `react-movable` list item is dragged by. Marking it with
 * `data-movable-handle` makes it the only part of the item that starts a drag,
 * which keeps the rest of the item free for its own clicks and text selection.
 */
export function DragHandle(props: { isDragged: boolean }) {
  return (
    <span
      data-movable-handle
      style={{
        display: "flex",
        cursor: props.isDragged ? "grabbing" : "grab",
        padding: "0 2px",
      }}
    >
      <IconGripVertical size={16} />
    </span>
  );
}
