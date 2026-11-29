using IsisFlow.Domain;
using IsisFlow.UI.Services;
using Xunit;

namespace IsisFlow.Components.Tests;

public sealed class BrandingTests
{
    [Theory]
    [InlineData("#9a4960")]
    [InlineData("#000000")]
    [InlineData("")]
    public void AcceptsReadableAccent(string color) => Branding.ValidateAccent(color);

    [Theory]
    [InlineData("#ffffff")]
    [InlineData("#bbbbbb")]
    [InlineData("url(javascript:alert(1))")]
    public void RejectsLowContrastOrMalformedAccent(string color) => Assert.Throws<DomainException>(() => Branding.ValidateAccent(color));
}
