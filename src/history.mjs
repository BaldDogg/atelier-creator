// Appearance is a flat set of scalar parameters. Consecutive input events from
// one range gesture replace its last snapshot; change ends the gesture.
export class AppearanceHistory {
  constructor(initial, limit = 60) {
    this.entries = [{...initial}];
    this.position = 0;
    this.limit = limit;
    this.activeRange = null;
  }
  get canUndo() { return this.position > 0; }
  get canRedo() { return this.position < this.entries.length - 1; }
  record(state, rangeKey = null) {
    if (JSON.stringify(state) === JSON.stringify(this.entries[this.position])) {
      this.activeRange = rangeKey;
      return false;
    }
    const replace = rangeKey && rangeKey === this.activeRange && !this.canRedo && this.position > 0;
    if (replace) this.entries[this.position] = {...state};
    else {
      this.entries.splice(this.position + 1);
      this.entries.push({...state});
      this.position++;
      if (this.entries.length > this.limit) { this.entries.shift(); this.position--; }
    }
    this.activeRange = rangeKey;
    return true;
  }
  endRange() { this.activeRange = null; }
  undo() {
    this.endRange();
    return this.canUndo ? {...this.entries[--this.position]} : null;
  }
  redo() {
    this.endRange();
    return this.canRedo ? {...this.entries[++this.position]} : null;
  }
}
