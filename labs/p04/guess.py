# P04 lab, part 1: a number-guessing game.
#
# The computer picks a secret whole number from 1 to 100. The player has 7 guesses.
# After each guess print one line:
#   Too low            if the guess is smaller than the secret
#   Too high           if it is bigger
#   Correct! 4 guesses (with the real count; "Correct! 1 guess" for one) if it is right,
#                      and the game ends at once
# If the 7 guesses are used up, print   Out of guesses. It was 42   (with the real secret).
# If the player types anything but digits (such as "ten", "4.5" or nothing at all),
# print   Whole numbers only   and ask again: that try does NOT count as a guess.
#
# A sample game, secret 42:
#   Guess? 50
#   Too high
#   Guess? ten
#   Whole numbers only
#   Guess? 25
#   Too low
#   Guess? 42
#   Correct! 3 guesses
#
# Run:  python3 guess.py        Check:  python3 check_p04.py

import os, random

# done for you: the checker sets GUESS_SECRET so that its tests are repeatable
secret = int(os.environ.get("GUESS_SECRET", random.randint(1, 100)))

guesses = 0
while guesses < 7:
    text = input("Guess? ").strip()
    # TODO: if text is not a whole number: print "Whole numbers only" and go round again (continue)
    guess = int(text)
    guesses += 1
    # TODO: compare guess with secret: Too low / Too high / Correct! N guesses (then stop the loop)

# TODO: if the loop ended because the guesses ran out, print "Out of guesses. It was N"
#       (hint: a while loop can have an else: block, which runs only if the loop was not ended by break)
