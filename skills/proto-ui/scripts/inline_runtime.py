"""Inline the bundled runtime in a UTF-8 prototype using the documented slots."""

import argparse
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("prototype", type=Path, help="HTML working copy to update in place")
    args = parser.parse_args()
    assets = Path(__file__).resolve().parents[1] / "assets"
    html = args.prototype.read_bytes()

    # Require explicit slots so unrelated scripts and custom styles are never replaced.
    for tag, ext in (("style", "css"), ("script", "js")):
        filename = f"proto-ui.{ext}"
        opening = f'<{tag} id="proto-ui-{tag}">'.encode()
        closing = f"</{tag}>".encode()
        slot = opening + f"/* contents of assets/{filename} */".encode() + closing
        if html.count(opening) != 1 or html.count(slot) != 1:
            parser.error(f"Expected one runtime slot: {slot.decode()}")
        html = html.replace(slot, opening + (assets / filename).read_bytes() + closing)

    args.prototype.write_bytes(html)


if __name__ == "__main__":
    main()
