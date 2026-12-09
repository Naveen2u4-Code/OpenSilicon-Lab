// with enable, the counter goes up by 1 at every clock
module tb_count;
    reg clk = 0, clear = 1, load = 0, enable = 0;
    reg [3:0] d = 0;
    wire [3:0] q;
    counter dut (.clk(clk), .clear(clear), .load(load), .enable(enable), .d(d), .q(q));
    always #5 clk = ~clk;

    initial begin
        @(negedge clk);
        clear = 0;  enable = 1;
        repeat (5) @(negedge clk);
        if (q === 5) $display("PASS"); else $display("FAIL: q is %0d after 5 clocks", q);
        $finish;
    end
endmodule
