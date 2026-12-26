import { Button } from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

/** names the page it leads up to, rather than just saying "back" */
export function BackLink(props: { to: string; children: ReactNode }) {
  return (
    <Button
      component={Link}
      to={props.to}
      variant="subtle"
      size="compact-md"
      leftSection={<IconArrowLeft size={16} />}
      // lines the arrow up with the content below instead of the button's edge
      ml="-0.5em"
    >
      {props.children}
    </Button>
  );
}
