import { DrawingList } from "../drawing-list";
import styles from "./main-view.css";

export function MainView() {
  return (
    <div className={styles.mainView}>
      <DrawingList />
    </div>
  );
}
