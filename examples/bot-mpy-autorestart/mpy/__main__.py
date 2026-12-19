import micropyxel as upyxel


COUNTER_FILE = "counter.txt"
FPS = 2


def load_counter():
    try:
        with open(COUNTER_FILE, "r") as file:
            value = int(file.read().strip())
            return value if 0 <= value <= 999 else 0
    except (OSError, ValueError):
        save_counter(0)
        return 0


def save_counter(value):
    with open(COUNTER_FILE, "w") as file:
        file.write(str(value))


def main():
    counter = load_counter()
    upyxel.init(start_audio=False)
    try:
        def update(rt):
            nonlocal counter
            if rt.frame_count and rt.frame_count % FPS == 0:
                counter = (counter + 1) % 1000
                save_counter(counter)

        def draw(rt):
            rt.cls(0)
            text = str(counter)
            rt.text(max(0, (rt.width - len(text) * 4) // 2), (rt.height - 6) // 2, text, 10)

        print("Persistent counter started at", counter)
        upyxel.run(update, draw, fps=FPS)
    finally:
        upyxel.destroy()


main()
