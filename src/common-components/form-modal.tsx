import { Modal, type ModalProps } from "@mantine/core";
import { useIsNarrow } from "../hooks/useMediaQuery";
import styles from "./form-modal.css";

/** a dialog with enough in it to deserve the whole screen on a phone */
export function FormModal(props: ModalProps) {
  const isNarrow = useIsNarrow();
  return (
    <Modal
      {...props}
      fullScreen={isNarrow}
      classNames={
        isNarrow
          ? { content: styles.fullContent, body: styles.fullBody }
          : undefined
      }
    />
  );
}
