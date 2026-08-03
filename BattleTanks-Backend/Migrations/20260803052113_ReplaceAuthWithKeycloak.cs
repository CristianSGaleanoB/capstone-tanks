using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace BattleTanks_Backend.Migrations
{
    /// <inheritdoc />
    public partial class ReplaceAuthWithKeycloak : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Players_Username",
                table: "Players");

            migrationBuilder.RenameColumn(
                name: "PasswordHash",
                table: "Players",
                newName: "KeycloakId");

            migrationBuilder.CreateIndex(
                name: "IX_Players_KeycloakId",
                table: "Players",
                column: "KeycloakId",
                unique: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_Players_KeycloakId",
                table: "Players");

            migrationBuilder.RenameColumn(
                name: "KeycloakId",
                table: "Players",
                newName: "PasswordHash");

            migrationBuilder.CreateIndex(
                name: "IX_Players_Username",
                table: "Players",
                column: "Username",
                unique: true);
        }
    }
}
