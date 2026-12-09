// clear sets the counter to 0
module tb_clear;
    reg clk = 0, clear = 1, load = 0, enable = 0;
    reg [3:0] d = 0;
    wire [3:0] q;
    counter dut (.clk(clk), .clear(clear), .load(load), .enable(enable), .d(d), .q(q));
    always #5 clk = ~clk;

    initial begin
        @(negedge clk);
        if (q === 0) $display("PASS"); else $display("FAIL: q is %d after clear", q);
        $finish;
    end
endmodule
