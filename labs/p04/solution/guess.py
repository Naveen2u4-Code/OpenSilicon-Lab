# P04 lab, part 1: reference solution.
import os, random

secret = int(os.environ.get("GUESS_SECRET", random.randint(1, 100)))

guesses = 0
while guesses < 7:
    text = input("Guess? ").strip()
    if not text.isdigit():
        print("Whole numbers only")
        continue
    guess = int(text)
    guesses += 1
    if guess < secret:
        print("Too low")
    elif guess > secret:
        print("Too high")
    else:
        print(f"Correct! {guesses} guess" + ("" if guesses == 1 else "es"))
        break
else:
    print(f"Out of guesses. It was {secret}")
