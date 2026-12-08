# F03 lab: a floorplan. nextpnr runs this before it places the design:
# every cell of u_en (the arithmetic) must stay inside a rectangle of the chip. x runs 0 to 25, y runs 0 to 31.
ctx.createRectangularRegion("ARITH", 7, 8, 12, 15)
for name, cell in ctx.cells:
    if name.startswith("u_en.") and cell.type == "ICESTORM_LC":
        ctx.constrainCellToRegion(name, "ARITH")
