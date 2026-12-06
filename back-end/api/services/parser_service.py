import re
from typing import List, Optional, Tuple
from api.models.schedule import CourseItem

IRAS_DAY_MAP = {
    'S': 'SUN',
    'M': 'MON',
    'T': 'TUE',
    'W': 'WED',
    'R': 'THU',
    'F': 'FRI',
    'A': 'SAT',
}

FULL_DAY_MAP = {
    'SUNDAY': 'SUN',
    'SUN': 'SUN',
    'MONDAY': 'MON',
    'MON': 'MON',
    'TUESDAY': 'TUE',
    'TUE': 'TUE',
    'TUES': 'TUE',
    'WEDNESDAY': 'WED',
    'WED': 'WED',
    'THURSDAY': 'THU',
    'THU': 'THU',
    'THUR': 'THU',
    'THURS': 'THU',
    'TH': 'THU',
    'FRIDAY': 'FRI',
    'FRI': 'FRI',
    'SATURDAY': 'SAT',
    'SAT': 'SAT',
}

HEADER_TOKENS = {
    'code', 'course', 'course id', 'course code', 'id',
    'name', 'title', 'course name', 'course title',
    'sec', 'section', 'room', 'room no', 'time', 'timing',
    'day', 'days', 'schedule', 'day/time', 'days/time',
    'attendance', 'attendance*', 'attendance %', 'attendance%',
    'grade', 'credit', 'credits', 'cr', 'faculty', 'instructor',
    'sl', 'sl.', 'no', 'no.', '#', 'status', 'semester',
}

CODE_CELL_RE = re.compile(r'^[A-Za-z]{2,6}[\s-]?\d{2,4}[A-Za-z]?$')
SERIAL_CELL_RE = re.compile(r'^\d{1,3}\.?$')
ATTENDANCE_CELL_RE = re.compile(r'^\d+\s*/\s*\d+$')
PERCENT_CELL_RE = re.compile(r'^\d+(?:\.\d+)?\s*%$')
CREDIT_CELL_RE = re.compile(r'^\d\.\d{1,2}$')
GRADE_CELL_RE = re.compile(r'^(?:[A-DFWZIa-dfwzi][+-]?|N/A|-)$')
STATUS_CELL_RE = re.compile(r'^(?:enrolled|registered|active|dropped|withdrawn|completed|pass|fail)$', re.IGNORECASE)
SECTION_CELL_RE = re.compile(r'^(?:sec(?:tion)?\.?\s*)?(\d{1,2}[A-Za-z]?|[A-Za-z])$', re.IGNORECASE)

STD_DAY_WORD = r'(?:SUNDAY|MONDAY|TUESDAY|WEDNESDAY|THURSDAY|FRIDAY|SATURDAY|SUN|MON|TUES?|WED|THURS?|THU|FRI|SAT)'
DAYS_TOKEN_RE = re.compile(
    rf'^(?:{STD_DAY_WORD}(?:[\s,/&]+{STD_DAY_WORD})*|[SMTWRAF]{{1,5}}|TH)$',
    re.IGNORECASE,
)

TIME_RANGE_RE = re.compile(
    r'(?:(?P<days>(?:' + STD_DAY_WORD + r'(?:[\s,/&]+' + STD_DAY_WORD + r')*|[SMTWRAF]{1,5}|TH))\s*(?::|\s)\s*)?'
    r'(?P<start>\d{1,2}:\d{2})\s*(?P<s_ampm>AM|PM)?\s*(?:-|to)\s*'
    r'(?P<end>\d{1,2}:\d{2})\s*(?P<e_ampm>AM|PM)?',
    re.IGNORECASE,
)

SPACE_DAYS_TIME_RE = re.compile(
    r'(?P<days>(?:' + STD_DAY_WORD + r'(?:[\s,/&]+' + STD_DAY_WORD + r')*|[SMTWRAF]{1,5}))\s*(?::|\s)\s*'
    r'(?P<start>\d{1,2}:\d{2})\s*(?P<s_ampm>AM|PM)?\s*(?:-|to)\s*'
    r'(?P<end>\d{1,2}:\d{2})\s*(?P<e_ampm>AM|PM)?',
    re.IGNORECASE,
)

CONDENSED_ROW_RE = re.compile(
    r'(?P<code>[A-Z]{2,5}\d{2,4}(?:[A-Z](?![a-z]))*)'
    r'(?P<middle>.+?)'
    r'(?P<days>(?i:' + STD_DAY_WORD + r'(?:,' + STD_DAY_WORD + r')*)|[SMTWRAF]{1,2})\s*:\s*'
    r'(?P<start>\d{1,2}:\d{2})\s*(?P<s_ampm>(?i:AM|PM))?\s*-\s*'
    r'(?P<end>\d{1,2}:\d{2})\s*(?P<e_ampm>(?i:AM|PM))?'
)


def _to_24h(time_str: str, meridiem: Optional[str]) -> str:
    h_str, m_str = time_str.strip().split(':')
    hour = int(h_str)
    minute = int(m_str)
    if meridiem:
        mer = meridiem.strip().upper()
        if mer == 'AM' and hour == 12:
            hour = 0
        elif mer == 'PM' and hour < 12:
            hour += 12
    return f"{hour:02d}:{minute:02d}"


def _format_time_range(
    start: str,
    s_ampm: Optional[str],
    end: str,
    e_ampm: Optional[str],
) -> str:
    if e_ampm and not s_ampm:
        start_hour = int(start.split(':')[0])
        end_hour = int(end.split(':')[0])
        if e_ampm.upper() == 'PM' and end_hour == 12 and start_hour < 12:
            s_ampm = 'AM'
        else:
            s_ampm = e_ampm
    return f"{_to_24h(start, s_ampm)} - {_to_24h(end, e_ampm)}"


def _normalize_course_code(raw_code: str) -> str:
    return re.sub(r'[\s-]+', '', raw_code.strip().upper())


def normalize_days(raw_days: str) -> str:
    """
    Converts IRAS day codes (e.g., 'ST', 'MW', 'AR', 'S', 'W') or standard day names
    into standardized comma-separated day names (e.g., 'SUN, TUE', 'MON, WED', 'SAT, THU').
    """
    clean_days = raw_days.strip().upper()
    if not clean_days or clean_days in ('TBA', 'N/A', '-'):
        return 'TBA'

    # Split on commas, slashes, ampersands, semicolons, or whitespace
    tokens = [t for t in re.split(r'[\s,/&;]+', clean_days) if t]

    # Check if all tokens are recognized standard/full day names (e.g., MON, WED or Sunday, Tuesday)
    if tokens and all(t in FULL_DAY_MAP for t in tokens):
        seen = []
        for t in tokens:
            mapped = FULL_DAY_MAP[t]
            if mapped not in seen:
                seen.append(mapped)
        return ", ".join(seen)

    # Otherwise map IRAS single-letter day codes (S, M, T, W, R, F, A)
    mapped_days: List[str] = []
    for char in clean_days:
        if char in IRAS_DAY_MAP:
            day = IRAS_DAY_MAP[char]
            if day not in mapped_days:
                mapped_days.append(day)

    return ", ".join(mapped_days) if mapped_days else clean_days


def _is_header_line(line: str) -> bool:
    stripped = line.strip()
    if not stripped:
        return True
    if any(ch.isdigit() for ch in stripped):
        return False

    lower = stripped.lower()
    if lower in HEADER_TOKENS:
        return True

    # Check tab/space-separated header row
    parts = [p.strip().lower() for p in re.split(r'[\t|]+', stripped) if p.strip()]
    if parts and all(p in HEADER_TOKENS for p in parts):
        return True

    # Check concatenated header row (e.g., "CodeNameSecRoomTimeAttendance*Attendance %Grade")
    residual = lower
    for token in sorted(HEADER_TOKENS, key=len, reverse=True):
        residual = residual.replace(token, '')
    residual = re.sub(r'[\s*%/|:#.-]+', '', residual)
    return residual == ''


def _preprocess_text(raw_text: str) -> str:
    text = raw_text.replace('\r\n', '\n').replace('\r', '\n')
    text = text.replace('\u00a0', ' ').replace('\u2013', '-').replace('\u2014', '-')
    return text


def _group_multiline_cells(lines: List[str]) -> List[str]:
    """
    Detects tables copied with one cell per line (each course starting with a
    standalone course code line) and regroups them into tab-separated rows.
    """
    standalone_code_indices: List[int] = []
    for idx, line in enumerate(lines):
        stripped = line.strip()
        if '\t' in line or not CODE_CELL_RE.match(stripped):
            continue
        # Exclude room codes (e.g., MK5006, BC6012, CENLAB2) that appear immediately
        # before a time/day/TBA line, or immediately after a numeric section within a row.
        next_line = lines[idx + 1].strip() if idx + 1 < len(lines) else ''
        prev_line = lines[idx - 1].strip() if idx > 0 else ''
        if next_line and (
            TIME_RANGE_RE.search(next_line)
            or DAYS_TOKEN_RE.match(next_line)
            or next_line.upper() == 'TBA'
        ):
            continue
        if (
            standalone_code_indices
            and (idx - standalone_code_indices[-1]) <= 3
            and prev_line
            and re.match(r'^\d{1,2}[A-Za-z]?$', prev_line)
        ):
            continue
        standalone_code_indices.append(idx)

    if not standalone_code_indices:
        return lines

    # Only regroup when standalone code lines are followed by non-code cell lines
    grouped: List[str] = []
    # Preserve any lines before the first standalone code line as-is
    for i in range(standalone_code_indices[0]):
        grouped.append(lines[i])

    for pos, start_idx in enumerate(standalone_code_indices):
        end_idx = standalone_code_indices[pos + 1] if pos + 1 < len(standalone_code_indices) else len(lines)
        chunk = [lines[j].strip() for j in range(start_idx, end_idx) if lines[j].strip()]
        # Skip trailing serial number belonging to the next row
        if len(chunk) > 2 and SERIAL_CELL_RE.match(chunk[-1]):
            chunk = chunk[:-1]
        grouped.append('\t'.join(chunk))

    return grouped


def _extract_time_from_cell(cell: str) -> Optional[Tuple[Optional[str], str]]:
    match = TIME_RANGE_RE.search(cell)
    if not match:
        return None
    raw_days = match.group('days')
    formatted_time = _format_time_range(
        match.group('start'),
        match.group('s_ampm'),
        match.group('end'),
        match.group('e_ampm'),
    )
    return raw_days, formatted_time


class ParserService:
    @classmethod
    def _parse_tabbed_row(cls, line: str) -> Optional[CourseItem]:
        raw_parts = [p.strip() for p in line.split('\t')]
        # Trim leading/trailing completely empty cells
        while raw_parts and not raw_parts[0]:
            raw_parts.pop(0)
        while raw_parts and not raw_parts[-1]:
            raw_parts.pop()
        if not raw_parts:
            return None

        # Drop leading serial number column if present
        if len(raw_parts) >= 2 and SERIAL_CELL_RE.match(raw_parts[0]) and CODE_CELL_RE.match(raw_parts[1]):
            raw_parts = raw_parts[1:]

        if not CODE_CELL_RE.match(raw_parts[0]):
            return None

        code = _normalize_course_code(raw_parts[0])
        rest = raw_parts[1:]

        time_idx: Optional[int] = None
        days_raw: Optional[str] = None
        time_str: Optional[str] = None

        for i, cell in enumerate(rest):
            if not cell:
                continue
            extracted = _extract_time_from_cell(cell)
            if extracted:
                days_raw, time_str = extracted
                time_idx = i
                break

        day_idx: Optional[int] = None
        if time_idx is not None and not days_raw:
            # Check adjacent cells for a separate Days column
            candidates = []
            if time_idx - 1 >= 0:
                candidates.append(time_idx - 1)
            if time_idx + 1 < len(rest):
                candidates.append(time_idx + 1)
            for idx in candidates:
                if rest[idx] and DAYS_TOKEN_RE.match(rest[idx]):
                    days_raw = rest[idx]
                    day_idx = idx
                    break

        # If no time was found, check for TBA
        if time_str is None:
            if any(c.upper() == 'TBA' for c in rest):
                days_raw = 'TBA'
                time_str = 'TBA'
            else:
                return None

        # Collect informative metadata cells (excluding time/day, attendance, %, grade, credits, status)
        used_indices = {idx for idx in (time_idx, day_idx) if idx is not None}
        pre_cells: List[str] = []
        post_cells: List[str] = []

        for i, cell in enumerate(rest):
            if i in used_indices or not cell:
                continue
            if ATTENDANCE_CELL_RE.match(cell) or PERCENT_CELL_RE.match(cell) or STATUS_CELL_RE.match(cell):
                continue
            if CREDIT_CELL_RE.match(cell):
                continue
            if time_idx is not None and i > time_idx and GRADE_CELL_RE.match(cell):
                continue

            if time_idx is None or i < time_idx:
                pre_cells.append(cell)
            else:
                post_cells.append(cell)

        # Resolve name, section, room from pre_cells (and post_cells if room appears after time)
        name = code
        section = '1'
        room = 'TBA'

        if len(pre_cells) >= 3:
            # Standard IRAS order: Name, Sec, Room (possibly with extra Faculty column)
            if SECTION_CELL_RE.match(pre_cells[0]) and not SECTION_CELL_RE.match(pre_cells[1]):
                section = SECTION_CELL_RE.match(pre_cells[0]).group(1)
                name = pre_cells[1]
                room = pre_cells[-1]
            else:
                name = pre_cells[0]
                # Find section among remaining cells
                sec_pos = None
                for idx in range(1, len(pre_cells)):
                    m = SECTION_CELL_RE.match(pre_cells[idx])
                    if m:
                        section = m.group(1)
                        sec_pos = idx
                        break
                # Room is typically the last cell before time (after section)
                if sec_pos is not None and sec_pos + 1 < len(pre_cells):
                    room = pre_cells[-1]
                elif len(pre_cells) >= 3:
                    room = pre_cells[2]
        elif len(pre_cells) == 2:
            if SECTION_CELL_RE.match(pre_cells[0]) and not SECTION_CELL_RE.match(pre_cells[1]):
                section = SECTION_CELL_RE.match(pre_cells[0]).group(1)
                name = pre_cells[1]
            elif SECTION_CELL_RE.match(pre_cells[1]):
                name = pre_cells[0]
                section = SECTION_CELL_RE.match(pre_cells[1]).group(1)
            else:
                name = pre_cells[0]
                room = pre_cells[1]
        elif len(pre_cells) == 1:
            name = pre_cells[0]

        if room == 'TBA' and post_cells:
            room = post_cells[0]

        return CourseItem(
            id=code,
            name=name.strip(),
            section=section.strip(),
            room=room.strip() or 'TBA',
            days=normalize_days(days_raw or 'TBA'),
            time=time_str,
        )

    @classmethod
    def _parse_spaced_row(cls, line: str) -> Optional[CourseItem]:
        cleaned = re.sub(r'^\s*\d{1,3}\.?\s+(?=[A-Za-z]{2,6})', '', line.strip())
        code_match = re.match(r'^(?P<code>[A-Za-z]{2,6}(?:[\s-]\d{2,4}|\d{2,4})[A-Za-z]?)\s+', cleaned)
        if not code_match:
            return None

        code = _normalize_course_code(code_match.group('code'))
        remainder = cleaned[code_match.end():]

        time_match = SPACE_DAYS_TIME_RE.search(remainder)
        if not time_match:
            return None

        middle = remainder[:time_match.start()].strip()
        days_norm = normalize_days(time_match.group('days'))
        time_str = _format_time_range(
            time_match.group('start'),
            time_match.group('s_ampm'),
            time_match.group('end'),
            time_match.group('e_ampm'),
        )

        # Extract Name, Section, Room from middle segment
        name = code
        section = '1'
        room = 'TBA'

        mid_match = re.match(
            r'^(?P<name>.+)\s+(?:sec(?:tion)?\.?\s*)?(?P<sec>\d{1,2}[A-Za-z]?)\s+(?P<room>(?:(?:Lab|Room|Hall|Bldg|Block)\s+)?[A-Za-z0-9_./-]+)$',
            middle,
            re.IGNORECASE,
        )
        if mid_match:
            name = mid_match.group('name').strip()
            section = mid_match.group('sec').strip()
            room = mid_match.group('room').strip()
        else:
            # Fallback: Name + Sec (room missing)
            sec_only = re.match(r'^(?P<name>.+)\s+(?P<sec>\d{1,2}[A-Za-z]?)$', middle)
            if sec_only:
                name = sec_only.group('name').strip()
                section = sec_only.group('sec').strip()
            elif middle:
                name = middle

        return CourseItem(
            id=code,
            name=name,
            section=section,
            room=room,
            days=days_norm,
            time=time_str,
        )

    @classmethod
    def _parse_condensed_text(cls, text: str) -> List[CourseItem]:
        courses: List[CourseItem] = []
        for match in CONDENSED_ROW_RE.finditer(text):
            code = _normalize_course_code(match.group('code'))
            middle = match.group('middle').strip()
            days_norm = normalize_days(match.group('days'))
            time_str = _format_time_range(
                match.group('start'),
                match.group('s_ampm'),
                match.group('end'),
                match.group('e_ampm'),
            )

            name = middle
            section = '1'
            room = 'TBA'

            # Match trailing digits (section) + room token (e.g. "...2041CENLAB2" or "...Design1MK5006")
            tail_match = re.match(r'^(?P<prefix>.*?)(?P<digits>\d+)(?P<room>[A-Z][A-Za-z0-9_-]*)$', middle)
            if tail_match:
                prefix = tail_match.group('prefix')
                digits = tail_match.group('digits')
                room = tail_match.group('room')

                if len(digits) >= 4:
                    # e.g., "Labwork based on CSE " + "2041" -> "Labwork based on CSE 204" + sec "1"
                    name = (prefix + digits[:-1]).strip()
                    section = digits[-1]
                elif len(digits) == 3 and re.search(r'[A-Za-z]\s*$', prefix):
                    # e.g., "CSE " + "204" (no room/sec boundary) - keep digits as part of name
                    name = (prefix + digits).strip()
                    section = '1'
                else:
                    name = prefix.strip()
                    section = digits

            courses.append(
                CourseItem(
                    id=code,
                    name=name or code,
                    section=section,
                    room=room,
                    days=days_norm,
                    time=time_str,
                )
            )
        return courses

    @classmethod
    def parse_raw_text(cls, raw_text: str) -> List[CourseItem]:
        if not raw_text or not raw_text.strip():
            return []

        normalized_text = _preprocess_text(raw_text)
        raw_lines = [line for line in normalized_text.split('\n') if not _is_header_line(line)]
        if not raw_lines:
            return []

        lines = _group_multiline_cells(raw_lines)
        courses: List[CourseItem] = []

        for line in lines:
            item: Optional[CourseItem] = None
            if '\t' in line:
                item = cls._parse_tabbed_row(line)
            if item is None:
                item = cls._parse_spaced_row(line)
            if item is not None:
                courses.append(item)
            else:
                # Per-line condensed fallback (also handles multiple courses pasted on one line)
                condensed_items = cls._parse_condensed_text(line)
                if condensed_items:
                    courses.extend(condensed_items)

        # Whole-text condensed fallback if line-level parsing yielded nothing
        if not courses:
            courses = cls._parse_condensed_text('\n'.join(raw_lines))

        return courses