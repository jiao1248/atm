import csv
from pathlib import Path

INPUT_TXT = "dbs_locator_results.txt"
OUTPUT_CSV = "dbs_atm_raw.csv"
REVIEW_CSV = "dbs_atm_raw_review.csv"


def normalize_line(s: str) -> str:
    return " ".join(s.replace("\u00a0", " ").split()).strip()


def split_blocks(text: str):
    lines = text.splitlines()
    blocks = []
    current = []

    for line in lines:
        line = normalize_line(line)
        if not line:
            if current:
                blocks.append(current)
                current = []
        else:
            current.append(line)

    if current:
        blocks.append(current)

    return blocks


def parse_block(block):
    """
    规则：
    - 第 1 行默认是 name
    - 后面所有行拼成 address
    - 如果只有 1 行，则视为不完整记录
    """
    if len(block) == 1:
        return {
            "name": block[0],
            "address": "",
            "complete": False,
            "raw_block": " | ".join(block),
        }

    name = block[0]
    address = " ".join(block[1:]).strip()

    return {
        "name": name,
        "address": address,
        "complete": True if address else False,
        "raw_block": " | ".join(block),
    }


def main():
    input_path = Path(INPUT_TXT)
    if not input_path.exists():
        raise FileNotFoundError(f"Cannot find {INPUT_TXT}")

    text = input_path.read_text(encoding="utf-8")
    blocks = split_blocks(text)

    parsed = [parse_block(b) for b in blocks]

    complete_rows = []
    review_rows = []

    seen = set()
    for row in parsed:
        key = (row["name"].lower(), row["address"].lower())
        if key in seen:
            continue
        seen.add(key)

        if row["complete"]:
            complete_rows.append({
                "name": row["name"],
                "address": row["address"],
            })
        else:
            review_rows.append(row)

    with open(OUTPUT_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["name", "address"])
        writer.writeheader()
        writer.writerows(complete_rows)

    with open(REVIEW_CSV, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(
            f,
            fieldnames=["name", "address", "complete", "raw_block"]
        )
        writer.writeheader()
        writer.writerows(review_rows)

    print(f"Saved {len(complete_rows)} complete rows to {OUTPUT_CSV}")
    print(f"Saved {len(review_rows)} incomplete rows to {REVIEW_CSV}")


if __name__ == "__main__":
    main()