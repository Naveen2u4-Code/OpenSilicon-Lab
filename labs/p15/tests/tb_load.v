// load comes before enable
module tb_load;
    reg clk = 0, clear = 1, load = 0, enable = 0;
    reg [3:0] d = 0;
    wire [3:0] q;
    counter dut (.clk(clk), .clear(clear), .load(load), .enable(enable), .d(d), .q(q));
    always #5 clk = ~clk;

    initial begin
        @(negedge clk);
        clear = 0;  load = 1;  enable = 1;  d = 9;
        @(negedge clk);
        if (q === 9) $display("PASS"); else $display("FAIL: loaded 9, q is %0d", q);
        $finish;
    end
endmodule
