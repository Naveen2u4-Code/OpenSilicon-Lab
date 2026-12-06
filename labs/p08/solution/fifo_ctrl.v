// fifo_ctrl.v: read and write pointers of a small synchronous FIFO (P08 lab input).
// Someone edited this file in a hurry. Your bracket checker will find what they broke.
// Brackets in comments, like this one ), do not count.

module fifo_ctrl #(parameter AW = 4) (
    input  wire          clk,
    input  wire          rst_n,
    input  wire          wr_en,
    input  wire          rd_en,
    output wire [AW-1:0] wr_addr,
    output wire [AW-1:0] rd_addr,
    output wire          full,
    output wire          empty
);
    reg [AW:0] wr_ptr, rd_ptr;     // one extra bit tells full from empty

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            wr_ptr <= {(AW+1){1'b0}};
            rd_ptr <= {(AW+1){1'b0}};
        end else begin
            if (wr_en && !full)  wr_ptr <= wr_ptr + 1'b1;
            if (rd_en && !empty) rd_ptr <= rd_ptr + 1'b1;
            if (wr_en && full)   $display("write while full :( dropped at %t", $time);
        end
    end

    assign wr_addr = wr_ptr[AW-1:0];
    assign rd_addr = rd_ptr[AW-1:0);
    assign empty   = (wr_ptr == rd_ptr);
    assign full    = (wr_ptr[AW] != rd_ptr[AW]) && (wr_ptr[AW-1:0] == rd_ptr[AW-1:0]);
endmodule
