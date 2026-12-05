# Checkpoint Thesis Map

An interactive map that presents a master's thesis on present-day Israeli checkpoints in the West Bank and the journeys Palestinians make through them. It is a presentation aid for the thesis defense, not a publication. Settler violence is out of scope.

## Language

### Map content

**Checkpoint**:
A fixed place on the map where movement is controlled or blocked: a military checkpoint, a flying checkpoint, an iron gate, an earth mound, and so on.
_Avoid_: Barrier, obstacle, roadblock (these are kinds of checkpoint, expressed as Categories)

**Category**:
The kind of a Checkpoint, shown by its symbol and color in the Legend.
_Avoid_: Type, class

**Field**:
A named piece of information recorded for every Checkpoint (e.g. average waiting time). Fields are defined by the Author, because the thesis lens is still open.
_Avoid_: Attribute, metric, property

**Context layer**:
Neutral background geography that helps explain a Checkpoint, such as settlement areas or bypass roads. It can be hidden and carries no stories of its own.
_Avoid_: Overlay, settlement layer

### Interviews and journeys

**Interview**:
One narrator's account, numbered as in the source book. It has a subject, text, and a Journey.
_Avoid_: Story, testimony, report

**Journey**:
The path an Interview describes, made of one or more Routes. One Journey can pass several Checkpoints.
_Avoid_: Overlay, trip

**Route**:
One leg of a Journey, from one place to another on one date.
_Avoid_: Path, road

**Segment**:
A drawn piece of a Route travelled in a single Travel mode.
_Avoid_: Line, section

**Travel mode**:
How a Segment was travelled (by car on a paved road, by car on a dirt road, on foot…), drawn as a line style in the Legend.
_Avoid_: Transport, means

**Subject**:
A reusable tag describing what an Interview is about (long wait, blocked passage, injury). Visitors can filter Checkpoints by Subject.
_Avoid_: Topic, category (Category means a kind of Checkpoint)

**Post**:
A social media post about one Checkpoint, copied in by the Author with its link.
_Avoid_: Tweet, social item

### Presentation

**Legend**:
The key that explains every symbol, line style and Context layer, and lets the viewer show or hide each one.
_Avoid_: Key, map key

**Mini-card**:
The small preview of a Checkpoint shown when zoomed in, or on hover.
_Avoid_: Tooltip, popup, preview

**Panel**:
The side panel that slides in when a Checkpoint is clicked, with the tabs Overview, Interviews and Social media.
_Avoid_: Sidebar, drawer

**Snapshot**:
One file holding all the map's data, used as a backup and as the offline fallback.
_Avoid_: Export, dump

### People

**Author**:
The thesis author, a non-coder who enters all content through `/admin`.
_Avoid_: Admin user, editor

**Visitor**:
Anyone viewing the map, typically a committee member at the defense.
_Avoid_: User, reader
