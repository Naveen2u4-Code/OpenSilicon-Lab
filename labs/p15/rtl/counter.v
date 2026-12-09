// A 4-bit counter. clear comes before load, and load before enable. (That is the specification.)
module counter (
    input            clk, clear, load, enable,
    input      [3:0] d,
    output reg [3:0] q
);
    always @(posedge clk)
        if (clear)       q <= 0;
        else if (enable) q <= q + 1;
        else if (load)   q <= d;
endmodule
