// this one waits for something that never happens
module tb_hang;
    reg clk = 0, clear = 1, load = 0, enable = 0;
    reg [3:0] d = 0;
    wire [3:0] q;
    counter dut (.clk(clk), .clear(clear), .load(load), .enable(enable), .d(d), .q(q));
    always #5 clk = ~clk;

    initial begin
        @(negedge clk);
        clear = 0;  enable = 0;
        wait (q == 3);
        $display("PASS");
        $finish;
    end
endmodule
