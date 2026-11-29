using System.Globalization;
using IsisFlow.Domain;

namespace IsisFlow.UI.Services;

public sealed record ClinicReport(string Title, string Note, string[] Columns, IReadOnlyList<string[]> Rows);

public static class ReportData
{
    public static readonly (string Key, string Title)[] Types =
    [
        ("revenue", "Faturamento e recebimentos"), ("expenses", "Despesas"), ("profit", "Lucro estimado"),
        ("appointments", "Atendimentos"), ("procedures", "Procedimentos"), ("patients", "Pacientes"),
        ("receivables", "Contas a receber"), ("inventory", "Estoque"), ("consumed", "Produtos utilizados"),
        ("margin", "Margem por procedimento")
    ];

    public static ClinicReport Build(ClinicState state, string type, DateOnly from, DateOnly to)
    {
        if (from > to) throw new DomainException("A data inicial precisa ser anterior ou igual à final.");
        var title = Types.SingleOrDefault(item => item.Key == type).Title ?? throw new DomainException("Relatório inválido.");
        bool InDate(ClinicEntry row) => ClinicalMetrics.InPeriod(row["date"], from, to);
        bool Created(ClinicEntry row) => ClinicalMetrics.SaoPauloDate(row.CreatedAt) >= from && ClinicalMetrics.SaoPauloDate(row.CreatedAt) <= to;
        string Patient(ClinicEntry row) => state.Name("Patients", row["patient"]);
        var transactions = state.Rows("FinancialTransactions");
        var appointments = state.Rows("Appointments");
        ClinicReport Report(string note, string[] columns, IEnumerable<string[]> rows) => new(title, note, columns, rows.ToArray());

        switch (type)
        {
            case "revenue":
            case "expenses":
                var kind = type == "revenue" ? "Receita" : "Despesa";
                return Report("Valores previstos pelo vencimento. Pago e saldo refletem a situação atual de cada lançamento.",
                    ["Vencimento", "Descrição", "Paciente", "Categoria", "Valor previsto", "Pago acumulado", "Taxas acumuladas", "Saldo atual"],
                    transactions.Where(row => row["type"] == kind && InDate(row)).OrderBy(row => row["date"])
                    .Select(row => new[] { Date(row["date"]), row["name"], Patient(row), row["category"], Brl(row.Number("amount")), Brl(row.Number("paid")), Brl(row.Number("fee")), Brl(row.Number("amount") - row.Number("paid")) }));
            case "profit":
                var metrics = ClinicalMetrics.Calculate(state, from, to);
                return Report("Resultado de caixa estimado com pagamentos do período. Saldos iniciais seguem o cadastro. Custos de produtos não são deduzidos novamente das despesas pagas.",
                    ["Indicador", "Valor"], new[] { new[] { "Recebimentos líquidos", Brl(metrics.Received) }, new[] { "Despesas pagas", Brl(metrics.Expenses) }, new[] { "Resultado de caixa estimado", Brl(metrics.Profit) } });
            case "appointments":
                return Report("Agendamentos e bloqueios pela data prevista de atendimento.",
                    ["Data e horário", "Paciente", "Procedimento", "Duração (min)", "Situação", "Valor previsto"],
                    appointments.Where(InDate).OrderBy(row => row["date"]).Select(row => new[] { Date(row["date"]), Patient(row), state.Name("Procedures", row["procedure"]), row["duration"], row["status"], Brl(row.Number("amount")) }));
            case "patients":
                return Report("Pacientes cadastrados no período, incluindo arquivados.",
                    ["Cadastro", "Nome", "CPF", "Telefone", "Origem", "Situação"],
                    state.Rows("Patients").Where(Created).OrderBy(row => row["name"]).Select(row => new[] { ClinicalMetrics.SaoPauloDate(row.CreatedAt).ToString("dd/MM/yyyy"), row["name"], row["cpf"], row["phone"], row["source"], row["status"] }));
            case "receivables":
                return Report("Receitas com saldo atual positivo e vencimento no período escolhido.",
                    ["Vencimento", "Paciente", "Descrição", "Previsto", "Pago", "A receber"],
                    transactions.Where(row => row["type"] == "Receita" && InDate(row) && row.Number("amount") > row.Number("paid")).OrderBy(row => row["date"])
                    .Select(row => new[] { Date(row["date"]), Patient(row), row["name"], Brl(row.Number("amount")), Brl(row.Number("paid")), Brl(row.Number("amount") - row.Number("paid")) }));
            case "inventory":
                return Report("Posição atual de todos os lotes. O filtro de período não altera este inventário.",
                    ["Produto", "Lote", "Validade", "Unidade", "Saldo", "Custo unitário", "Valor em estoque"],
                    state.Rows("ProductBatches").Select(batch =>
                    {
                        var product = state.Rows("Products").SingleOrDefault(row => row.Id == batch["product"]);
                        var balance = state.Rows("InventoryMovements").Where(row => row["batch"] == batch.Id).Sum(row => row.Number("quantity"));
                        return new[] { product?["name"] ?? "Produto não encontrado", batch["name"], Date(batch["expires"]), product?["unit"] ?? "", Number(balance), Brl(batch.Number("cost")), Brl(balance * batch.Number("cost")) };
                    }));
            case "consumed":
                return Report("Saídas vinculadas a atendimentos, pela data de registro da movimentação. Custos preservados no momento do consumo.",
                    ["Data", "Paciente", "Produto", "Lote", "Quantidade", "Custo total"],
                    state.Rows("InventoryMovements").Where(row => row["clinicalRecord"] != "" && row.Number("quantity") < 0 && Created(row))
                    .Select(row =>
                    {
                        var batch = state.Rows("ProductBatches").SingleOrDefault(batch => batch.Id == row["batch"]);
                        return new[] { ClinicalMetrics.SaoPauloDate(row.CreatedAt).ToString("dd/MM/yyyy"), Patient(row), state.Name("Products", batch?["product"] ?? ""), batch?["name"] ?? "", Number(-row.Number("quantity")), Brl(-row.Number("quantity") * row.Number("cost")) };
                    }));
            case "procedures":
            case "margin":
                return Report("Atendimentos concluídos no período. Margem bruta considera valor previsto menos produtos consumidos, sem despesas gerais ou taxas. Custos ausentes são sinalizados.",
                    ["Procedimento", "Atendimentos", "Valor previsto", "Custo registrado", "Margem bruta", "Margem (%)", "Registros sem custo"],
                    appointments.Where(row => InDate(row) && row["status"] == "Concluído").GroupBy(row => row["procedure"]).Select(group =>
                    {
                        var ids = group.Select(row => row.Id).ToHashSet();
                        var records = state.Rows("ClinicalRecords").Where(row => ids.Contains(row["appointment"]) && row["status"] == "Finalizado").ToArray();
                        var value = group.Sum(row => row.Number("amount"));
                        var cost = records.Sum(row => row.Number("actualCost"));
                        var missing = ids.Count(id => !records.Any(row => row["appointment"] == id && row["actualCost"] != ""));
                        return new[] { state.Name("Procedures", group.Key), group.Count().ToString(), Brl(value), Brl(cost), Brl(value - cost), value == 0 ? "Não aplicável" : Number(Money.Round((value - cost) / value * 100)), missing.ToString() };
                    }));
            default: throw new DomainException("Relatório inválido.");
        }
    }

    public static string Csv(ClinicReport report)
    {
        static string Cell(string value)
        {
            var significant = value.TrimStart();
            var safe = significant.Length > 0 && "=+-@".Contains(significant[0]) ? "'" + value : value;
            return "\"" + safe.Replace("\"", "\"\"") + "\"";
        }
        return "\uFEFF" + string.Join("\r\n", new[] { report.Columns }.Concat(report.Rows).Select(row => string.Join(';', row.Select(Cell))));
    }

    public static string PrintText(ClinicReport report) => report.Note + "\n\n" + string.Join("\n\n", report.Rows.Select(row => string.Join("\n", report.Columns.Select((column, index) => column + " — " + row[index]))));
    private static string Brl(decimal value) => Money.Round(value).ToString("C2", CultureInfo.GetCultureInfo("pt-BR"));
    private static string Number(decimal value) => value.ToString("0.##", CultureInfo.GetCultureInfo("pt-BR"));
    private static string Date(string value) => DateTime.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date)
        ? date.ToString(value.Contains('T') ? "dd/MM/yyyy HH:mm" : "dd/MM/yyyy") : value;
}
